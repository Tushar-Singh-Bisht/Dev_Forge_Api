import {
  AuditLog,
  DiaryEntry,
  Difficulty,
  ExperienceLevel,
  Goal,
  GoalMilestone,
  GoalPriority,
  GoalStatus,
  Mood,
  RefreshTokenRecord,
  User,
  XpLedgerEntry,
  XpSourceType,
} from '../../domain/entities';
import { DbSession } from './database';

export interface CreateUserInput {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: 'user' | 'admin';
  experienceLevel: ExperienceLevel;
  favoriteStack: string[];
  createdAt: string;
}

export interface UpdateProfileInput {
  name?: string;
  bio?: string;
  githubUrl?: string | null;
  linkedinUrl?: string | null;
  favoriteStack?: string[];
  experienceLevel?: ExperienceLevel;
  avatarUrl?: string | null;
  dailyHourGoal?: number;
}

export interface UpdateGamificationInput {
  totalXp: number;
  level: number;
  currentStreak: number;
  longestStreak: number;
  lastActiveDate: string | null;
}

export interface UserRepository {
  findById(id: string, tx?: DbSession): Promise<User | null>;
  findByEmail(email: string, tx?: DbSession): Promise<User | null>;
  create(input: CreateUserInput, tx?: DbSession): Promise<User>;
  updateProfile(userId: string, input: UpdateProfileInput, tx?: DbSession): Promise<User>;
  updatePasswordHash(userId: string, passwordHash: string, tx?: DbSession): Promise<void>;
  updateGamification(
    userId: string,
    input: UpdateGamificationInput,
    tx?: DbSession
  ): Promise<User>;
}

export interface RefreshTokenRepository {
  create(record: Omit<RefreshTokenRecord, 'revokedAt' | 'replacedByHash'>, tx?: DbSession): Promise<void>;
  findByTokenHash(tokenHash: string, tx?: DbSession): Promise<RefreshTokenRecord | null>;
  markRotated(tokenHash: string, replacedByHash: string, revokedAt: string, tx?: DbSession): Promise<void>;
  revokeFamily(familyId: string, revokedAt: string, tx?: DbSession): Promise<void>;
  revokeAllForUser(userId: string, revokedAt: string, tx?: DbSession): Promise<void>;
}

export interface DiaryListQuery {
  userId: string;
  search?: string;
  language?: string;
  difficulty?: Difficulty;
  mood?: Mood;
  tag?: string;
  goalId?: string;
  fromDate?: string;
  toDate?: string;
  sortBy: 'activityDate' | 'createdAt' | 'codingHours' | 'xpEarned';
  sortOrder: 'asc' | 'desc';
  page: number;
  limit: number;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface CreateDiaryInput {
  id: string;
  userId: string;
  goalId: string | null;
  title: string;
  description: string;
  programmingLanguage: string;
  difficulty: Difficulty;
  codingHours: number;
  mood: Mood;
  tags: string[];
  resources: string[];
  xpEarned: number;
  activityDate: string;
  idempotencyKey: string | null;
  createdAt: string;
}

export interface UpdateDiaryInput {
  goalId?: string | null;
  title?: string;
  description?: string;
  programmingLanguage?: string;
  difficulty?: Difficulty;
  codingHours?: number;
  mood?: Mood;
  tags?: string[];
  resources?: string[];
  xpEarned?: number;
  activityDate?: string;
}

export interface DiaryRepository {
  create(input: CreateDiaryInput, tx?: DbSession): Promise<DiaryEntry>;
  findById(id: string, userId: string, tx?: DbSession): Promise<DiaryEntry | null>;
  findByIdempotencyKey(
    userId: string,
    idempotencyKey: string,
    tx?: DbSession
  ): Promise<DiaryEntry | null>;
  list(query: DiaryListQuery, tx?: DbSession): Promise<PaginatedResult<DiaryEntry>>;
  listAllForUser(userId: string, tx?: DbSession): Promise<DiaryEntry[]>;
  update(
    id: string,
    userId: string,
    input: UpdateDiaryInput,
    updatedAt: string,
    tx?: DbSession
  ): Promise<DiaryEntry>;
  softDelete(id: string, userId: string, deletedAt: string, tx?: DbSession): Promise<void>;
  getDistinctActivityDates(userId: string, tx?: DbSession): Promise<string[]>;
  getCodingHoursForGoal(goalId: string, userId: string, tx?: DbSession): Promise<number>;
}

export interface CreateGoalInput {
  id: string;
  userId: string;
  title: string;
  description: string;
  category: string;
  priority: GoalPriority;
  status: GoalStatus;
  progress: number;
  targetHours: number | null;
  deadline: string | null;
  milestones: Array<{ id: string; title: string; isCompleted: boolean; position: number }>;
  createdAt: string;
}

export interface UpdateGoalInput {
  title?: string;
  description?: string;
  category?: string;
  priority?: GoalPriority;
  status?: GoalStatus;
  progress?: number;
  targetHours?: number | null;
  deadline?: string | null;
  completedAt?: string | null;
}

export interface GoalRepository {
  create(input: CreateGoalInput, tx?: DbSession): Promise<Goal>;
  findById(id: string, userId: string, tx?: DbSession): Promise<Goal | null>;
  listByUser(
    userId: string,
    filter?: { status?: GoalStatus; priority?: GoalPriority },
    tx?: DbSession
  ): Promise<Goal[]>;
  update(
    id: string,
    userId: string,
    input: UpdateGoalInput,
    updatedAt: string,
    tx?: DbSession
  ): Promise<Goal>;
  delete(id: string, userId: string, tx?: DbSession): Promise<void>;
  addMilestone(
    goalId: string,
    milestone: Omit<GoalMilestone, 'goalId'>,
    tx?: DbSession
  ): Promise<GoalMilestone>;
  toggleMilestone(
    milestoneId: string,
    goalId: string,
    isCompleted: boolean,
    tx?: DbSession
  ): Promise<GoalMilestone | null>;
  deleteMilestone(milestoneId: string, goalId: string, tx?: DbSession): Promise<boolean>;
}

export interface XpLedgerRepository {
  append(
    entry: Omit<XpLedgerEntry, 'createdAt'> & { createdAt: string },
    tx?: DbSession
  ): Promise<void>;
  sumForUser(userId: string, tx?: DbSession): Promise<number>;
  hasRewardForSource(
    userId: string,
    sourceType: XpSourceType,
    sourceId: string,
    tx?: DbSession
  ): Promise<boolean>;
  listRecentByUser(userId: string, limit: number, tx?: DbSession): Promise<XpLedgerEntry[]>;
}

export interface AuditLogRepository {
  record(entry: Omit<AuditLog, 'createdAt'> & { createdAt: string }, tx?: DbSession): Promise<void>;
  listByUser(userId: string, limit: number, tx?: DbSession): Promise<AuditLog[]>;
}
