import { NextFunction, Request, RequestHandler, Response } from 'express';
import { ZodError, ZodSchema } from 'zod';
import { ValidationError } from '../../../domain/errors';

export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>
): RequestHandler {
  return (req, res, next) => {
    fn(req, res, next).catch(next);
  };
}

function mapZodError(err: ZodError): ValidationError {
  const details = err.issues.map((issue) => ({
    field: issue.path.join('.') || undefined,
    issue: issue.message,
  }));
  return new ValidationError('Request validation failed', details);
}

export function validateBody<T>(schema: ZodSchema<T>): RequestHandler {
  return (req, _res, next) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      next(mapZodError(parsed.error));
      return;
    }
    req.body = parsed.data;
    next();
  };
}

export function validateQuery<T>(schema: ZodSchema<T>): RequestHandler {
  return (req, _res, next) => {
    const parsed = schema.safeParse(req.query);
    if (!parsed.success) {
      next(mapZodError(parsed.error));
      return;
    }
    req.query = parsed.data as unknown as Request['query'];
    next();
  };
}

export function validateParams<T>(schema: ZodSchema<T>): RequestHandler {
  return (req, _res, next) => {
    const parsed = schema.safeParse(req.params);
    if (!parsed.success) {
      next(mapZodError(parsed.error));
      return;
    }
    req.params = parsed.data as unknown as Request['params'];
    next();
  };
}
