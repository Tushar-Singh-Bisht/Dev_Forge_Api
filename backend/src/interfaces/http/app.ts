import express, { Express } from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import { AppConfig } from '../../config/env';
import { DatabaseClient } from '../../application/ports/database';
import { TokenService } from '../../application/ports/security';
import { AuthService } from '../../application/services/authService';
import { DiaryService } from '../../application/services/diaryService';
import { GoalService } from '../../application/services/goalService';
import { AnalyticsService } from '../../application/services/analyticsService';
import { ProfileService } from '../../application/services/profileService';
import { StructuredLogger } from '../../infrastructure/observability/logger';
import { MetricsRegistry } from '../../infrastructure/observability/metrics';
import { requestContextMiddleware } from './middleware/requestContext';
import { InMemoryRateLimiter } from './middleware/rateLimiter';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { createHealthRouter } from './routes/healthRoutes';
import { createAuthRouter } from './routes/authRoutes';
import { createDiaryRouter } from './routes/diaryRoutes';
import { createGoalRouter } from './routes/goalRoutes';
import { createAnalyticsRouter } from './routes/analyticsRoutes';
import { createProfileRouter } from './routes/profileRoutes';
import { createDocsRouter } from './routes/docsRoutes';

export interface AppDependencies {
  config: AppConfig;
  db: DatabaseClient;
  logger: StructuredLogger;
  metrics: MetricsRegistry;
  tokenService: TokenService;
  authService: AuthService;
  diaryService: DiaryService;
  goalService: GoalService;
  analyticsService: AnalyticsService;
  profileService: ProfileService;
}

export interface CreatedApp {
  app: Express;
  shutdownRateLimiters: () => void;
}

export function createApp(deps: AppDependencies): CreatedApp {
  const { config } = deps;
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'https:'],
          connectSrc: ["'self'"],
        },
      },
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(
    cors({
      origin(origin, callback) {
        // Allow non-browser clients (curl/tests) with no Origin header, or allowlisted origins
        if (!origin || config.corsOriginList.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error(`Origin ${origin} not allowed by CORS`));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id', 'Idempotency-Key'],
    })
  );

  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());
  app.use(requestContextMiddleware(deps.logger, deps.metrics));

  const globalRateLimiter = new InMemoryRateLimiter(
    config.RATE_LIMIT_WINDOW_MS,
    config.RATE_LIMIT_MAX_REQUESTS,
    'global'
  );
  const authRateLimiter = new InMemoryRateLimiter(
    config.RATE_LIMIT_WINDOW_MS,
    config.AUTH_RATE_LIMIT_MAX_REQUESTS,
    'auth'
  );

  const apiRouter = express.Router();
  apiRouter.use(globalRateLimiter.middleware());
  apiRouter.use(createHealthRouter(deps.db, deps.metrics));
  apiRouter.use(createDocsRouter());
  apiRouter.use(
    createAuthRouter(
      deps.authService,
      deps.tokenService,
      authRateLimiter.middleware(),
      config.REFRESH_TOKEN_TTL_DAYS,
      config.COOKIE_SECURE
    )
  );
  apiRouter.use(createDiaryRouter(deps.diaryService, deps.tokenService));
  apiRouter.use(createGoalRouter(deps.goalService, deps.tokenService));
  apiRouter.use(createAnalyticsRouter(deps.analyticsService, deps.tokenService));
  apiRouter.use(createProfileRouter(deps.profileService, deps.tokenService));

  // Primary versioned API mount + compatibility alias on /api
  app.use('/api/v1', apiRouter);
  app.use('/api', apiRouter);

  app.use(notFoundHandler);
  app.use(errorHandler(deps.logger, config.NODE_ENV === 'production'));

  return {
    app,
    shutdownRateLimiters: () => {
      globalRateLimiter.stop();
      authRateLimiter.stop();
    },
  };
}
