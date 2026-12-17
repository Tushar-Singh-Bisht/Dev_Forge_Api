import { NextFunction, Request, Response } from 'express';
import { DomainError } from '../../../domain/errors';
import { StructuredLogger } from '../../../infrastructure/observability/logger';

export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    error: {
      code: 'ROUTE_NOT_FOUND',
      message: `No route matches ${req.method} ${req.originalUrl}`,
      requestId: req.requestId,
    },
  });
}

export function errorHandler(logger: StructuredLogger, isProduction: boolean) {
  return (err: unknown, req: Request, res: Response, _next: NextFunction): void => {
    if (err instanceof DomainError) {
      res.status(err.statusCode).json({
        error: {
          code: err.code,
          message: err.message,
          ...(err.details ? { details: err.details } : {}),
          requestId: req.requestId,
        },
      });
      return;
    }

    // Handle malformed JSON request body from express.json()
    if (
      err instanceof SyntaxError &&
      'status' in err &&
      (err as { status?: number }).status === 400
    ) {
      res.status(400).json({
        error: {
          code: 'INVALID_JSON',
          message: 'Malformed JSON request body',
          requestId: req.requestId,
        },
      });
      return;
    }

    logger.error('unhandled_error', {
      requestId: req.requestId,
      method: req.method,
      path: req.originalUrl,
      errorName: err instanceof Error ? err.name : 'UnknownError',
      errorMessage: err instanceof Error ? err.message : String(err),
      stack: !isProduction && err instanceof Error ? err.stack : undefined,
    });

    res.status(500).json({
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: isProduction
          ? 'An unexpected internal error occurred'
          : err instanceof Error
            ? err.message
            : 'Internal server error',
        requestId: req.requestId,
      },
    });
  };
}
