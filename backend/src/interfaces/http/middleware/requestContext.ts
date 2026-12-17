import crypto from 'node:crypto';
import { NextFunction, Request, Response } from 'express';
import { StructuredLogger } from '../../../infrastructure/observability/logger';
import { MetricsRegistry } from '../../../infrastructure/observability/metrics';

export function requestContextMiddleware(
  logger: StructuredLogger,
  metrics: MetricsRegistry
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const incomingId = req.header('x-request-id');
    const requestId =
      incomingId && incomingId.length <= 128 && /^[a-zA-Z0-9_-]+$/.test(incomingId)
        ? incomingId
        : crypto.randomUUID();

    req.requestId = requestId;
    res.setHeader('X-Request-Id', requestId);

    const start = process.hrtime.bigint();
    res.on('finish', () => {
      const durationMs = Number(process.hrtime.bigint() - start) / 1_000_000;
      const routePath = req.route?.path
        ? `${req.baseUrl}${String(req.route.path)}`
        : req.path;

      metrics.recordRequest(req.method, routePath, res.statusCode, durationMs);
      logger.info('http_request', {
        requestId,
        method: req.method,
        path: req.originalUrl,
        statusCode: res.statusCode,
        durationMs: Number(durationMs.toFixed(2)),
        userId: req.auth?.userId ?? null,
      });
    });

    next();
  };
}
