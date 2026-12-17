import { NextFunction, Request, Response } from 'express';
import { RateLimitError } from '../../../domain/errors';

interface Bucket {
  count: number;
  resetAt: number;
}

export class InMemoryRateLimiter {
  private readonly buckets = new Map<string, Bucket>();
  private readonly cleanupTimer: NodeJS.Timeout;

  constructor(
    private readonly windowMs: number,
    private readonly maxRequests: number,
    private readonly keyPrefix: string
  ) {
    this.cleanupTimer = setInterval(() => {
      const now = Date.now();
      for (const [k, b] of this.buckets.entries()) {
        if (b.resetAt <= now) this.buckets.delete(k);
      }
    }, Math.max(windowMs, 60_000));
    this.cleanupTimer.unref();
  }

  middleware() {
    return (req: Request, res: Response, next: NextFunction): void => {
      const ip = req.ip || req.socket.remoteAddress || 'unknown';
      const key = `${this.keyPrefix}:${ip}`;
      const now = Date.now();

      let bucket = this.buckets.get(key);
      if (!bucket || bucket.resetAt <= now) {
        bucket = { count: 0, resetAt: now + this.windowMs };
        this.buckets.set(key, bucket);
      }

      bucket.count += 1;
      const remaining = Math.max(0, this.maxRequests - bucket.count);
      const retryAfterSeconds = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));

      res.setHeader('X-RateLimit-Limit', String(this.maxRequests));
      res.setHeader('X-RateLimit-Remaining', String(remaining));
      res.setHeader('X-RateLimit-Reset', String(Math.ceil(bucket.resetAt / 1000)));

      if (bucket.count > this.maxRequests) {
        res.setHeader('Retry-After', String(retryAfterSeconds));
        next(new RateLimitError(retryAfterSeconds));
        return;
      }

      next();
    };
  }

  stop(): void {
    clearInterval(this.cleanupTimer);
  }
}
