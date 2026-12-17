import { Router } from 'express';
import { DatabaseClient } from '../../../application/ports/database';
import { MetricsRegistry } from '../../../infrastructure/observability/metrics';
import { asyncHandler } from '../middleware/validate';

export function createHealthRouter(db: DatabaseClient, metrics: MetricsRegistry): Router {
  const router = Router();

  router.get('/health/live', (_req, res) => {
    res.status(200).json({
      status: 'ok',
      service: 'devforge-api',
      timestamp: new Date().toISOString(),
    });
  });

  router.get(
    '/health/ready',
    asyncHandler(async (_req, res) => {
      try {
        await db.ping();
        res.status(200).json({
          status: 'ready',
          database: { dialect: db.dialect, status: 'up' },
          timestamp: new Date().toISOString(),
        });
      } catch {
        res.status(503).json({
          status: 'not_ready',
          database: { dialect: db.dialect, status: 'down' },
          timestamp: new Date().toISOString(),
        });
      }
    })
  );

  router.get('/metrics', (req, res) => {
    if (req.accepts(['application/json', 'text/plain']) === 'application/json') {
      res.status(200).json(metrics.getSnapshot());
      return;
    }
    res.setHeader('Content-Type', 'text/plain; version=0.0.4; charset=utf-8');
    res.status(200).send(metrics.toPrometheusText());
  });

  return router;
}
