import { Router } from 'express';

export const openApiSpec = {
  openapi: '3.1.0',
  info: {
    title: 'DevForge API',
    version: '1.0.0',
    description:
      'Production-grade REST API for DevForge: developer learning diary, coding hours tracker, XP & streak engine, goals & milestones, and analytics.',
  },
  servers: [{ url: '/api/v1', description: 'Primary v1 API' }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  paths: {
    '/health/live': { get: { summary: 'Liveness probe', tags: ['Observability'], responses: { '200': { description: 'Process alive' } } } },
    '/health/ready': { get: { summary: 'Readiness probe (verifies DB connectivity)', tags: ['Observability'], responses: { '200': { description: 'Ready' }, '503': { description: 'Database unavailable' } } } },
    '/metrics': { get: { summary: 'Runtime metrics (Prometheus text or JSON)', tags: ['Observability'], responses: { '200': { description: 'Metrics snapshot' } } } },
    '/auth/register': { post: { summary: 'Register a new developer account', tags: ['Auth'], responses: { '201': { description: 'Account created' }, '409': { description: 'Email already exists' } } } },
    '/auth/login': { post: { summary: 'Authenticate and receive access + rotating refresh tokens', tags: ['Auth'], responses: { '200': { description: 'Authenticated' }, '401': { description: 'Invalid credentials' } } } },
    '/auth/refresh': { post: { summary: 'Rotate refresh token with reuse detection', tags: ['Auth'], responses: { '200': { description: 'New token pair issued' }, '401': { description: 'Invalid or replayed token' } } } },
    '/auth/logout': { post: { summary: 'Revoke current refresh token family', tags: ['Auth'], responses: { '204': { description: 'Logged out' } } } },
    '/auth/logout-all': { post: { summary: 'Revoke all active sessions for user', tags: ['Auth'], security: [{ bearerAuth: [] }], responses: { '204': { description: 'All sessions revoked' } } } },
    '/auth/change-password': { post: { summary: 'Change password and revoke all sessions', tags: ['Auth'], security: [{ bearerAuth: [] }], responses: { '204': { description: 'Password updated' } } } },
    '/auth/me': { get: { summary: 'Fetch authenticated user profile', tags: ['Auth'], security: [{ bearerAuth: [] }], responses: { '200': { description: 'Current user' } } } },
    '/diary': {
      post: { summary: 'Create diary entry (supports Idempotency-Key)', tags: ['Diary'], security: [{ bearerAuth: [] }], responses: { '201': { description: 'Created' }, '200': { description: 'Idempotent replay' } } },
      get: { summary: 'List diary entries with search, filters, sort, and pagination', tags: ['Diary'], security: [{ bearerAuth: [] }], responses: { '200': { description: 'Paginated entries' } } },
    },
    '/diary/{id}': {
      get: { summary: 'Get diary entry by ID', tags: ['Diary'], security: [{ bearerAuth: [] }], responses: { '200': { description: 'Entry details' }, '404': { description: 'Not found' } } },
      put: { summary: 'Update diary entry and recalculate XP/streaks atomically', tags: ['Diary'], security: [{ bearerAuth: [] }], responses: { '200': { description: 'Updated' } } },
      delete: { summary: 'Soft-delete diary entry and reverse XP atomically', tags: ['Diary'], security: [{ bearerAuth: [] }], responses: { '200': { description: 'Deleted' } } },
    },
    '/goals': {
      post: { summary: 'Create learning goal with optional milestones', tags: ['Goals'], security: [{ bearerAuth: [] }], responses: { '201': { description: 'Goal created' } } },
      get: { summary: 'List user goals enriched with logged coding hours', tags: ['Goals'], security: [{ bearerAuth: [] }], responses: { '200': { description: 'Goals list' } } },
    },
    '/goals/{id}': {
      get: { summary: 'Get goal by ID', tags: ['Goals'], security: [{ bearerAuth: [] }], responses: { '200': { description: 'Goal details' } } },
      put: { summary: 'Update goal status/progress (awards +50 XP on completion)', tags: ['Goals'], security: [{ bearerAuth: [] }], responses: { '200': { description: 'Goal updated' } } },
      delete: { summary: 'Delete goal', tags: ['Goals'], security: [{ bearerAuth: [] }], responses: { '204': { description: 'Goal deleted' } } },
    },
    '/goals/{id}/milestones': {
      post: { summary: 'Add milestone to goal', tags: ['Goals'], security: [{ bearerAuth: [] }], responses: { '201': { description: 'Milestone added' } } },
    },
    '/goals/{id}/milestones/{milestoneId}': {
      patch: { summary: 'Toggle milestone completion and auto-sync goal progress', tags: ['Goals'], security: [{ bearerAuth: [] }], responses: { '200': { description: 'Milestone toggled' } } },
      delete: { summary: 'Remove milestone', tags: ['Goals'], security: [{ bearerAuth: [] }], responses: { '200': { description: 'Milestone removed' } } },
    },
    '/dashboard': { get: { summary: 'Get dashboard summary, level progress, streaks, and 14-day series', tags: ['Analytics'], security: [{ bearerAuth: [] }], responses: { '200': { description: 'Dashboard data' } } } },
    '/analytics': { get: { summary: 'Get full analytics (7d/30d/90d/1y) + 365-day heatmap', tags: ['Analytics'], security: [{ bearerAuth: [] }], responses: { '200': { description: 'Analytics report' } } } },
    '/profile': {
      get: { summary: 'Get profile, level progress, and recent security audit logs', tags: ['Profile'], security: [{ bearerAuth: [] }], responses: { '200': { description: 'Profile data' } } },
      put: { summary: 'Update developer profile and daily hour goal', tags: ['Profile'], security: [{ bearerAuth: [] }], responses: { '200': { description: 'Profile updated' } } },
    },
    '/profile/export': { get: { summary: 'Export user data as JSON or formula-safe CSV', tags: ['Profile'], security: [{ bearerAuth: [] }], responses: { '200': { description: 'Downloadable export' } } } },
  },
};

export function createDocsRouter(): Router {
  const router = Router();

  router.get('/docs/openapi.json', (_req, res) => {
    res.status(200).json(openApiSpec);
  });

  router.get('/docs', (_req, res) => {
    const endpointRows = Object.entries(openApiSpec.paths)
      .flatMap(([path, methods]) =>
        Object.entries(methods).map(([method, meta]) => {
          const m = method.toUpperCase();
          return `<tr><td><code>${m}</code></td><td><code>/api/v1${path}</code></td><td>${meta.tags.join(', ')}</td><td>${meta.summary}</td></tr>`;
        })
      )
      .join('');

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.status(200).send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>DevForge API Reference</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; max-width: 980px; margin: 40px auto; padding: 0 20px; background: #0f172a; color: #e2e8f0; }
    h1 { color: #818cf8; margin-bottom: 4px; }
    p { color: #94a3b8; }
    a { color: #38bdf8; }
    table { width: 100%; border-collapse: collapse; margin-top: 24px; background: #1e293b; border-radius: 8px; overflow: hidden; }
    th, td { text-align: left; padding: 12px 14px; border-bottom: 1px solid #334155; font-size: 14px; }
    th { background: #0f172a; color: #cbd5e1; text-transform: uppercase; font-size: 12px; letter-spacing: 0.05em; }
    code { background: #0f172a; padding: 2px 6px; border-radius: 4px; color: #a5b4fc; }
  </style>
</head>
<body>
  <h1>DevForge API v1.0.0</h1>
  <p>OpenAPI 3.1 Specification: <a href="/api/v1/docs/openapi.json">/api/v1/docs/openapi.json</a></p>
  <table>
    <thead><tr><th>Method</th><th>Endpoint</th><th>Tag</th><th>Summary</th></tr></thead>
    <tbody>${endpointRows}</tbody>
  </table>
</body>
</html>`);
  });

  return router;
}
