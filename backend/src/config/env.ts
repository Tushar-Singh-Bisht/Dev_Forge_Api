import { z } from 'zod';
import dotenv from 'dotenv';

dotenv.config();

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
    APP_NAME: z.string().min(1).default('devforge-api'),

    DB_CLIENT: z.enum(['sqlite', 'postgres']).default('sqlite'),
    SQLITE_PATH: z.string().min(1).default('./data/devforge.db'),
    DATABASE_URL: z.string().optional(),
    DB_POOL_MAX: z.coerce.number().int().min(1).max(100).default(20),

    JWT_ACCESS_SECRET: z
      .string()
      .min(16, 'JWT_ACCESS_SECRET must be at least 16 characters')
      .default('devforge-local-development-secret-key-change-me'),
    JWT_ACCESS_TTL_SECONDS: z.coerce.number().int().min(60).max(86400).default(900),
    REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(7),
    COOKIE_SECURE: z
      .enum(['true', 'false'])
      .default('false')
      .transform((v) => v === 'true'),

    CORS_ORIGINS: z.string().default('http://localhost:5173,http://127.0.0.1:5173'),

    RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).default(900000),
    RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().min(10).default(300),
    AUTH_RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().min(5).default(20),
  })
  .superRefine((val, ctx) => {
    if (val.DB_CLIENT === 'postgres' && !val.DATABASE_URL) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['DATABASE_URL'],
        message: 'DATABASE_URL is required when DB_CLIENT=postgres',
      });
    }
    if (val.NODE_ENV === 'production' && val.JWT_ACCESS_SECRET.includes('change-me')) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['JWT_ACCESS_SECRET'],
        message: 'A unique strong JWT_ACCESS_SECRET must be set in production',
      });
    }
    if (val.NODE_ENV === 'production' && val.JWT_ACCESS_SECRET.length < 32) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['JWT_ACCESS_SECRET'],
        message: 'JWT_ACCESS_SECRET must be at least 32 characters in production',
      });
    }
  });

export type AppConfig = z.infer<typeof envSchema> & {
  corsOriginList: string[];
};

export function loadConfig(overrides?: Record<string, string | undefined>): AppConfig {
  const raw = { ...process.env, ...overrides };
  const parsed = envSchema.parse(raw);
  return {
    ...parsed,
    corsOriginList: parsed.CORS_ORIGINS.split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  };
}
