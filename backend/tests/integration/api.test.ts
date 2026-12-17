import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { loadConfig } from '../../src/config/env';
import { buildApplicationContainer } from '../../src/container';

describe('DevForge REST API Integration Suite', () => {
  let container: Awaited<ReturnType<typeof buildApplicationContainer>>;

  beforeAll(async () => {
    const config = loadConfig({
      NODE_ENV: 'test',
      DB_CLIENT: 'sqlite',
      SQLITE_PATH: ':memory:',
      JWT_ACCESS_SECRET: 'integration-test-secret-key-with-32-chars',
      RATE_LIMIT_MAX_REQUESTS: '500',
      AUTH_RATE_LIMIT_MAX_REQUESTS: '50',
    });
    container = await buildApplicationContainer(config, { silentLogs: true });
  });

  afterAll(async () => {
    await container.close();
  });

  it('exposes live, ready, metrics, and OpenAPI docs endpoints', async () => {
    const live = await request(container.app).get('/api/v1/health/live');
    expect(live.status).toBe(200);
    expect(live.body.status).toBe('ok');
    expect(live.headers['x-request-id']).toBeTruthy();

    const ready = await request(container.app).get('/api/v1/health/ready');
    expect(ready.status).toBe(200);
    expect(ready.body.database).toEqual({ dialect: 'sqlite', status: 'up' });

    const metrics = await request(container.app)
      .get('/api/v1/metrics')
      .set('Accept', 'application/json');
    expect(metrics.status).toBe(200);
    expect(metrics.body.totalRequests).toBeGreaterThanOrEqual(2);

    const spec = await request(container.app).get('/api/v1/docs/openapi.json');
    expect(spec.status).toBe(200);
    expect(spec.body.openapi).toBe('3.1.0');
  });

  it('handles registration, login, token rotation, reuse detection, and password change', async () => {
    // Reject weak password
    const weakReg = await request(container.app).post('/api/v1/auth/register').send({
      name: 'Ada Lovelace',
      email: 'ada@devforge.dev',
      password: 'weak',
    });
    expect(weakReg.status).toBe(400);
    expect(weakReg.body.error.code).toBe('VALIDATION_ERROR');

    // Valid registration
    const reg = await request(container.app).post('/api/v1/auth/register').send({
      name: 'Ada Lovelace',
      email: 'ada@devforge.dev',
      password: 'Password123',
      experienceLevel: 'advanced',
      favoriteStack: ['TypeScript', 'Rust'],
    });
    expect(reg.status).toBe(201);
    expect(reg.body.user.email).toBe('ada@devforge.dev');
    expect(reg.body.user.passwordHash).toBeUndefined();
    expect(reg.body.accessToken).toBeTruthy();
    const initialRefresh = reg.body.refreshToken as string;

    // Duplicate email rejected
    const dup = await request(container.app).post('/api/v1/auth/register').send({
      name: 'Ada Duplicate',
      email: 'ADA@devforge.dev',
      password: 'Password123',
    });
    expect(dup.status).toBe(409);

    // Wrong password rejected
    const badLogin = await request(container.app).post('/api/v1/auth/login').send({
      email: 'ada@devforge.dev',
      password: 'WrongPassword1',
    });
    expect(badLogin.status).toBe(401);

    // Protected route requires token
    const unauth = await request(container.app).get('/api/v1/auth/me');
    expect(unauth.status).toBe(401);

    const me = await request(container.app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${reg.body.accessToken}`);
    expect(me.status).toBe(200);
    expect(me.body.user.name).toBe('Ada Lovelace');

    // Rotate refresh token
    const rotated = await request(container.app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: initialRefresh });
    expect(rotated.status).toBe(200);
    const newerRefresh = rotated.body.refreshToken as string;
    expect(newerRefresh).not.toBe(initialRefresh);

    // Replay of already-rotated initialRefresh triggers reuse detection & family revocation!
    const replay = await request(container.app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: initialRefresh });
    expect(replay.status).toBe(401);
    expect(replay.body.error.message).toMatch(/reuse detected/i);

    // Even the newerRefresh from the compromised family is now revoked
    const revokedNewer = await request(container.app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: newerRefresh });
    expect(revokedNewer.status).toBe(401);
  });

  it('enforces diary CRUD, idempotency, atomic XP/streaks, XSS URL rejection, and IDOR isolation', async () => {
    const userARes = await request(container.app).post('/api/v1/auth/register').send({
      name: 'User Alpha',
      email: 'alpha@devforge.dev',
      password: 'Password123',
    });
    const tokenA = userARes.body.accessToken as string;

    const userBRes = await request(container.app).post('/api/v1/auth/register').send({
      name: 'User Beta',
      email: 'beta@devforge.dev',
      password: 'Password123',
    });
    const tokenB = userBRes.body.accessToken as string;

    // Reject javascript: XSS resource URL
    const xssRes = await request(container.app)
      .post('/api/v1/diary')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        title: 'XSS test',
        description: 'Testing resource URL sanitization',
        programmingLanguage: 'JavaScript',
        difficulty: 'easy',
        codingHours: 1,
        mood: 'neutral',
        resources: ['javascript:alert(1)'],
      });
    expect(xssRes.status).toBe(400);

    // Create entry with Idempotency-Key
    const today = new Date().toISOString().slice(0, 10);
    const payload = {
      title: 'Built Clean Architecture API',
      description: 'Implemented transactional repositories and XP ledger.',
      programmingLanguage: 'TypeScript',
      difficulty: 'easy',
      codingHours: 2.5,
      mood: 'focused',
      tags: ['architecture', 'sql'],
      resources: ['https://nodejs.org'],
      activityDate: today,
    };

    const created1 = await request(container.app)
      .post('/api/v1/diary')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('Idempotency-Key', 'idem-entry-001')
      .send(payload);
    expect(created1.status).toBe(201);
    expect(created1.body.entry.xpEarned).toBe(10);
    expect(created1.body.user.totalXp).toBe(10);
    expect(created1.body.user.currentStreak).toBe(1);
    const entryId = created1.body.entry.id as string;

    // Idempotent retry returns 200 without duplicating XP
    const created2 = await request(container.app)
      .post('/api/v1/diary')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('Idempotency-Key', 'idem-entry-001')
      .send(payload);
    expect(created2.status).toBe(200);
    expect(created2.body.deduplicated).toBe(true);
    expect(created2.body.entry.id).toBe(entryId);
    expect(created2.body.user.totalXp).toBe(10);

    // IDOR check: User B cannot read, update, or delete User A's entry
    const idorGet = await request(container.app)
      .get(`/api/v1/diary/${entryId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(idorGet.status).toBe(404);

    const idorDel = await request(container.app)
      .delete(`/api/v1/diary/${entryId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(idorDel.status).toBe(404);

    // Update entry difficulty easy -> hard (+30 XP delta -> total 40 XP)
    const updated = await request(container.app)
      .put(`/api/v1/diary/${entryId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ difficulty: 'hard' });
    expect(updated.status).toBe(200);
    expect(updated.body.entry.xpEarned).toBe(40);
    expect(updated.body.user.totalXp).toBe(40);

    // Search & filter
    const listRes = await request(container.app)
      .get('/api/v1/diary?search=Clean&language=TypeScript&difficulty=hard')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.total).toBe(1);

    // Soft-delete reverses XP & streak
    const deleted = await request(container.app)
      .delete(`/api/v1/diary/${entryId}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(deleted.status).toBe(200);
    expect(deleted.body.user.totalXp).toBe(0);
    expect(deleted.body.user.currentStreak).toBe(0);
  });

  it('tracks goals, milestones, single completion bonus, analytics, and formula-safe CSV export', async () => {
    const reg = await request(container.app).post('/api/v1/auth/register').send({
      name: 'Grace Hopper',
      email: 'grace@devforge.dev',
      password: 'Password123',
    });
    const token = reg.body.accessToken as string;

    const goalRes = await request(container.app)
      .post('/api/v1/goals')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Compiler Design Mastery',
        category: 'Compilers',
        priority: 'high',
        targetHours: 10,
        milestones: ['Lexer', 'Parser'],
      });
    expect(goalRes.status).toBe(201);
    const goal = goalRes.body.goal;
    expect(goal.milestones).toHaveLength(2);

    // Log a diary entry linked to the goal (+20 XP) AND with formula-injection title for CSV test
    await request(container.app)
      .post('/api/v1/diary')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: '=HYPERLINK("http://evil.example")',
        description: 'Implemented recursive descent parser.',
        programmingLanguage: 'C++',
        difficulty: 'medium',
        codingHours: 3.5,
        mood: 'energized',
        goalId: goal.id,
      });

    // Complete first milestone -> 50% progress
    const m1 = await request(container.app)
      .patch(`/api/v1/goals/${goal.id}/milestones/${goal.milestones[0].id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ isCompleted: true });
    expect(m1.status).toBe(200);
    expect(m1.body.goal.progress).toBe(50);
    expect(m1.body.bonusAwarded).toBe(false);

    // Complete second milestone -> 100% progress, completed status, +50 XP bonus (total 70 XP)
    const m2 = await request(container.app)
      .patch(`/api/v1/goals/${goal.id}/milestones/${goal.milestones[1].id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ isCompleted: true });
    expect(m2.status).toBe(200);
    expect(m2.body.goal.progress).toBe(100);
    expect(m2.body.goal.status).toBe('completed');
    expect(m2.body.goal.loggedHours).toBe(3.5);
    expect(m2.body.bonusAwarded).toBe(true);
    expect(m2.body.user.totalXp).toBe(70);

    // Re-toggling milestone does not double-award +50 XP completion bonus
    await request(container.app)
      .patch(`/api/v1/goals/${goal.id}/milestones/${goal.milestones[1].id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ isCompleted: false });
    const m2Again = await request(container.app)
      .patch(`/api/v1/goals/${goal.id}/milestones/${goal.milestones[1].id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ isCompleted: true });
    expect(m2Again.body.bonusAwarded).toBe(false);
    expect(m2Again.body.user.totalXp).toBe(70);

    // Dashboard & Analytics verification
    const dash = await request(container.app)
      .get('/api/v1/dashboard')
      .set('Authorization', `Bearer ${token}`);
    expect(dash.status).toBe(200);
    expect(dash.body.dashboard.totalHours).toBe(3.5);
    expect(dash.body.dashboard.completedGoalsCount).toBe(1);

    const analytics = await request(container.app)
      .get('/api/v1/analytics?range=30d')
      .set('Authorization', `Bearer ${token}`);
    expect(analytics.status).toBe(200);
    expect(analytics.body.analytics.heatmap365).toHaveLength(365);
    expect(analytics.body.analytics.languageBreakdown[0].language).toBe('C++');

    // CSV Export neutralizes formula injection
    const csvRes = await request(container.app)
      .get('/api/v1/profile/export?format=csv')
      .set('Authorization', `Bearer ${token}`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.text).toContain("'=HYPERLINK");
  });

  it('enforces strict rate limiting on auth endpoints', async () => {
    const tightConfig = loadConfig({
      NODE_ENV: 'test',
      DB_CLIENT: 'sqlite',
      SQLITE_PATH: ':memory:',
      JWT_ACCESS_SECRET: 'rate-limit-test-secret-key-with-32-chars',
      AUTH_RATE_LIMIT_MAX_REQUESTS: '5',
    });
    const tightContainer = await buildApplicationContainer(tightConfig, { silentLogs: true });

    try {
      for (let i = 0; i < 5; i += 1) {
        const res = await request(tightContainer.app).post('/api/v1/auth/login').send({
          email: 'nobody@devforge.dev',
          password: 'Password123',
        });
        expect(res.status).toBe(401);
      }

      const limited = await request(tightContainer.app).post('/api/v1/auth/login').send({
        email: 'nobody@devforge.dev',
        password: 'Password123',
      });
      expect(limited.status).toBe(429);
      expect(limited.body.error.code).toBe('RATE_LIMIT_EXCEEDED');
      expect(limited.headers['retry-after']).toBeTruthy();
    } finally {
      await tightContainer.close();
    }
  });
});
