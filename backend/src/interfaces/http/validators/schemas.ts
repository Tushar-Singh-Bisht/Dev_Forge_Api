import { z } from 'zod';

const safeHttpUrl = z
  .string()
  .trim()
  .max(500)
  .refine(
    (val) => {
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
      } catch {
        return false;
      }
    },
    { message: 'URL must be a valid http:// or https:// address' }
  );

const nullableHttpUrl = z
  .union([safeHttpUrl, z.literal(''), z.null()])
  .transform((v) => (v === '' ? null : v));

const isoCalendarDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must use YYYY-MM-DD format')
  .refine((val) => {
    const [y, m, d] = val.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
  }, 'Date must be a valid calendar date');

export const uuidParamSchema = z.object({
  id: z.string().uuid('Invalid resource identifier'),
});

export const milestoneParamSchema = z.object({
  id: z.string().uuid('Invalid goal identifier'),
  milestoneId: z.string().uuid('Invalid milestone identifier'),
});

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Invalid email address').max(255),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128)
    .regex(/[A-Za-z]/, 'Password must contain at least one letter')
    .regex(/[0-9]/, 'Password must contain at least one digit'),
  experienceLevel: z.enum(['beginner', 'intermediate', 'advanced', 'senior']).optional(),
  favoriteStack: z.array(z.string().trim().min(1).max(40)).max(15).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1).max(128),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(10).max(512).optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z
    .string()
    .min(8, 'New password must be at least 8 characters')
    .max(128)
    .regex(/[A-Za-z]/, 'New password must contain at least one letter')
    .regex(/[0-9]/, 'New password must contain at least one digit'),
});

export const createDiarySchema = z.object({
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().min(3).max(10_000),
  programmingLanguage: z.string().trim().min(1).max(50),
  difficulty: z.enum(['easy', 'medium', 'hard']),
  codingHours: z.coerce.number().positive('Coding hours must be greater than 0').max(24),
  mood: z.enum(['energized', 'focused', 'neutral', 'tired', 'frustrated']),
  tags: z.array(z.string().trim().min(1).max(32)).max(15).default([]),
  resources: z.array(safeHttpUrl).max(10).default([]),
  goalId: z.string().uuid().nullable().optional(),
  activityDate: isoCalendarDate.optional(),
  idempotencyKey: z.string().trim().min(4).max(128).nullable().optional(),
});

export const updateDiarySchema = z
  .object({
    title: z.string().trim().min(2).max(160).optional(),
    description: z.string().trim().min(3).max(10_000).optional(),
    programmingLanguage: z.string().trim().min(1).max(50).optional(),
    difficulty: z.enum(['easy', 'medium', 'hard']).optional(),
    codingHours: z.coerce.number().positive().max(24).optional(),
    mood: z.enum(['energized', 'focused', 'neutral', 'tired', 'frustrated']).optional(),
    tags: z.array(z.string().trim().min(1).max(32)).max(15).optional(),
    resources: z.array(safeHttpUrl).max(10).optional(),
    goalId: z.string().uuid().nullable().optional(),
    activityDate: isoCalendarDate.optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const listDiaryQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  language: z.string().trim().max(50).optional(),
  difficulty: z.enum(['easy', 'medium', 'hard']).optional(),
  mood: z.enum(['energized', 'focused', 'neutral', 'tired', 'frustrated']).optional(),
  tag: z.string().trim().max(32).optional(),
  goalId: z.string().uuid().optional(),
  fromDate: isoCalendarDate.optional(),
  toDate: isoCalendarDate.optional(),
  sortBy: z.enum(['activityDate', 'createdAt', 'codingHours', 'xpEarned']).default('activityDate'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});

export const createGoalSchema = z.object({
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().max(2000).default(''),
  category: z.string().trim().min(1).max(50).default('general'),
  priority: z.enum(['low', 'medium', 'high']).default('medium'),
  targetHours: z.coerce.number().positive().max(5000).nullable().optional(),
  deadline: isoCalendarDate.nullable().optional(),
  milestones: z.array(z.string().trim().min(1).max(160)).max(25).default([]),
});

export const updateGoalSchema = z
  .object({
    title: z.string().trim().min(2).max(160).optional(),
    description: z.string().trim().max(2000).optional(),
    category: z.string().trim().min(1).max(50).optional(),
    priority: z.enum(['low', 'medium', 'high']).optional(),
    status: z.enum(['active', 'completed', 'paused', 'archived']).optional(),
    progress: z.coerce.number().int().min(0).max(100).optional(),
    targetHours: z.coerce.number().positive().max(5000).nullable().optional(),
    deadline: isoCalendarDate.nullable().optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const listGoalsQuerySchema = z.object({
  status: z.enum(['active', 'completed', 'paused', 'archived']).optional(),
  priority: z.enum(['low', 'medium', 'high']).optional(),
});

export const createMilestoneSchema = z.object({
  title: z.string().trim().min(1).max(160),
});

export const toggleMilestoneSchema = z.object({
  isCompleted: z.boolean(),
});

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    bio: z.string().trim().max(600).optional(),
    githubUrl: nullableHttpUrl.optional(),
    linkedinUrl: nullableHttpUrl.optional(),
    favoriteStack: z.array(z.string().trim().min(1).max(40)).max(15).optional(),
    experienceLevel: z.enum(['beginner', 'intermediate', 'advanced', 'senior']).optional(),
    avatarUrl: nullableHttpUrl.optional(),
    dailyHourGoal: z.coerce.number().min(0.5).max(16).optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'At least one profile field must be provided',
  });

export const analyticsQuerySchema = z.object({
  range: z.enum(['7d', '30d', '90d', '1y']).default('30d'),
});

export const exportQuerySchema = z.object({
  format: z.enum(['json', 'csv']).default('json'),
});
