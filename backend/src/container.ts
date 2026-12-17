import { AppConfig } from './config/env';
import { createDatabaseClient } from './infrastructure/database/createDatabase';
import { runMigrations } from './infrastructure/database/migrator';
import { SqlUserRepository } from './infrastructure/repositories/sqlUserRepository';
import { SqlRefreshTokenRepository } from './infrastructure/repositories/sqlRefreshTokenRepository';
import { SqlDiaryRepository } from './infrastructure/repositories/sqlDiaryRepository';
import { SqlGoalRepository } from './infrastructure/repositories/sqlGoalRepository';
import {
  SqlAuditLogRepository,
  SqlXpLedgerRepository,
} from './infrastructure/repositories/sqlLedgerAndAuditRepositories';
import { ScryptPasswordHasher } from './infrastructure/security/passwordHasher';
import { JwtTokenService } from './infrastructure/security/tokenService';
import { StructuredLogger } from './infrastructure/observability/logger';
import { MetricsRegistry } from './infrastructure/observability/metrics';
import { AuthService } from './application/services/authService';
import { DiaryService } from './application/services/diaryService';
import { GoalService } from './application/services/goalService';
import { AnalyticsService } from './application/services/analyticsService';
import { ProfileService } from './application/services/profileService';
import { createApp } from './interfaces/http/app';

export async function buildApplicationContainer(
  config: AppConfig,
  options?: { silentLogs?: boolean }
) {
  const db = createDatabaseClient(config);
  await runMigrations(db);

  const logger = new StructuredLogger(
    config.APP_NAME,
    config.LOG_LEVEL,
    options?.silentLogs ?? config.NODE_ENV === 'test'
  );
  const metrics = new MetricsRegistry();

  const userRepo = new SqlUserRepository(db);
  const refreshTokenRepo = new SqlRefreshTokenRepository(db);
  const diaryRepo = new SqlDiaryRepository(db);
  const goalRepo = new SqlGoalRepository(db);
  const xpLedgerRepo = new SqlXpLedgerRepository(db);
  const auditLogRepo = new SqlAuditLogRepository(db);

  const passwordHasher = new ScryptPasswordHasher();
  const tokenService = new JwtTokenService(
    config.JWT_ACCESS_SECRET,
    config.JWT_ACCESS_TTL_SECONDS
  );

  const authService = new AuthService(
    db,
    userRepo,
    refreshTokenRepo,
    auditLogRepo,
    passwordHasher,
    tokenService,
    config.JWT_ACCESS_TTL_SECONDS,
    config.REFRESH_TOKEN_TTL_DAYS
  );
  const diaryService = new DiaryService(
    db,
    diaryRepo,
    goalRepo,
    userRepo,
    xpLedgerRepo,
    auditLogRepo
  );
  const goalService = new GoalService(
    db,
    goalRepo,
    diaryRepo,
    userRepo,
    xpLedgerRepo,
    auditLogRepo
  );
  const analyticsService = new AnalyticsService(
    userRepo,
    diaryRepo,
    goalRepo,
    xpLedgerRepo
  );
  const profileService = new ProfileService(
    userRepo,
    diaryRepo,
    goalRepo,
    xpLedgerRepo,
    auditLogRepo
  );

  const { app, shutdownRateLimiters } = createApp({
    config,
    db,
    logger,
    metrics,
    tokenService,
    authService,
    diaryService,
    goalService,
    analyticsService,
    profileService,
  });

  return {
    app,
    db,
    logger,
    metrics,
    services: {
      authService,
      diaryService,
      goalService,
      analyticsService,
      profileService,
    },
    async close() {
      shutdownRateLimiters();
      await db.close();
    },
  };
}
