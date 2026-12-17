import { loadConfig } from '../../config/env';
import { buildApplicationContainer } from '../../container';
import { formatUtcDate } from '../../domain/policies/streakPolicy';

function daysAgo(n: number): string {
  const dt = new Date();
  dt.setUTCDate(dt.getUTCDate() - n);
  return formatUtcDate(dt);
}

async function seed(): Promise<void> {
  const config = loadConfig();
  const container = await buildApplicationContainer(config, { silentLogs: true });
  const meta = { ipAddress: '127.0.0.1', userAgent: 'devforge-seed/1.0' };

  try {
    const email = 'demo@devforge.dev';
    const { authService, goalService, diaryService, profileService } = container.services;

    let userId: string;
    try {
      const reg = await authService.register(
        {
          name: 'Alex Rivera',
          email,
          password: 'DevForge123!',
          experienceLevel: 'intermediate',
          favoriteStack: ['TypeScript', 'Node.js', 'React', 'PostgreSQL'],
        },
        meta
      );
      userId = reg.user.id;
    } catch {
      // eslint-disable-next-line no-console
      console.log(`Seed user ${email} already exists; skipping duplicate seed.`);
      return;
    }

    await profileService.updateProfile(
      userId,
      {
        bio: 'Backend-focused full-stack engineer mastering distributed systems, clean architecture, and SQL tuning.',
        githubUrl: 'https://github.com/tushar-singh-bisht',
        linkedinUrl: 'https://linkedin.com/in/example',
        dailyHourGoal: 2.5,
      },
      meta
    );

    const g1 = await goalService.create(
      userId,
      {
        title: 'Master Clean Architecture & TypeScript APIs',
        description: 'Build production-grade modular monolith services with full test coverage.',
        category: 'Backend',
        priority: 'high',
        targetHours: 25,
        deadline: daysAgo(-21),
        milestones: [
          'Design domain policies and error hierarchy',
          'Implement transactional SQL repositories',
          'Add rotating refresh token authentication',
          'Write integration test suite',
        ],
      },
      meta
    );

    await goalService.toggleMilestone(userId, g1.id, g1.milestones[0].id, true);
    await goalService.toggleMilestone(userId, g1.id, g1.milestones[1].id, true);

    const g2 = await goalService.create(
      userId,
      {
        title: 'PostgreSQL Query Optimization',
        description: 'Learn composite indexing, EXPLAIN ANALYZE, and N+1 elimination.',
        category: 'Databases',
        priority: 'medium',
        targetHours: 12,
        deadline: daysAgo(-14),
        milestones: ['Index selectivity exercises', 'Solve N+1 milestone fetching'],
      },
      meta
    );

    const sampleEntries = [
      {
        title: 'Implemented scrypt hashing & JWT rotation',
        description: 'Built token-family reuse detection and constant-time scrypt verification.',
        programmingLanguage: 'TypeScript',
        difficulty: 'hard' as const,
        codingHours: 3.0,
        mood: 'energized' as const,
        tags: ['security', 'auth', 'jwt'],
        resources: ['https://nodejs.org/api/crypto.html'],
        goalId: g1.id,
        activityDate: daysAgo(0),
      },
      {
        title: 'Composite index design for diary queries',
        description: 'Analyzed multi-filter diary pagination and added (user_id, deleted_at, activity_date) index.',
        programmingLanguage: 'SQL',
        difficulty: 'medium' as const,
        codingHours: 2.0,
        mood: 'focused' as const,
        tags: ['sql', 'performance'],
        resources: ['https://www.postgresql.org/docs/current/indexes.html'],
        goalId: g2.id,
        activityDate: daysAgo(1),
      },
      {
        title: 'Built Recharts analytics dashboard',
        description: 'Connected coding hours time-series and language distribution breakdown.',
        programmingLanguage: 'React',
        difficulty: 'medium' as const,
        codingHours: 2.5,
        mood: 'focused' as const,
        tags: ['react', 'charts', 'tailwind'],
        resources: [],
        goalId: g1.id,
        activityDate: daysAgo(2),
      },
      {
        title: 'Deterministic streak engine edge cases',
        description: 'Handled UTC day boundaries, backdated edits, and soft-delete reversals.',
        programmingLanguage: 'TypeScript',
        difficulty: 'hard' as const,
        codingHours: 1.5,
        mood: 'energized' as const,
        tags: ['algorithms', 'testing'],
        resources: [],
        goalId: g1.id,
        activityDate: daysAgo(3),
      },
      {
        title: 'Docker multi-stage build optimization',
        description: 'Reduced container image size using non-root Alpine runner stage.',
        programmingLanguage: 'Docker',
        difficulty: 'easy' as const,
        codingHours: 1.0,
        mood: 'neutral' as const,
        tags: ['devops', 'docker'],
        resources: [],
        goalId: null,
        activityDate: daysAgo(5),
      },
    ];

    for (const item of sampleEntries) {
      await diaryService.create(userId, item, meta);
    }

    // eslint-disable-next-line no-console
    console.log(`Seeded demo account: ${email} / DevForge123!`);
  } finally {
    await container.close();
  }
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
