export type UserRole = 'user' | 'admin';
export type ExperienceLevel = 'beginner' | 'intermediate' | 'advanced' | 'senior';
export type Difficulty = 'easy' | 'medium' | 'hard';
export type Mood = 'energized' | 'focused' | 'neutral' | 'tired' | 'frustrated';
export type GoalStatus = 'active' | 'completed' | 'paused' | 'archived';
export type GoalPriority = 'low' | 'medium' | 'high';
export type XpSourceType = 'diary_entry' | 'goal_completion';

export interface User {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  bio: string;
  githubUrl: string | null;
  linkedinUrl: string | null;
  favoriteStack: string[];
  experienceLevel: ExperienceLevel;
  avatarUrl: string | null;
  totalXp: number;
  level: number;
  currentStreak: number;
  longestStreak: number;
  lastActiveDate: string | null;
  dailyHourGoal: number;
  createdAt: string;
  updatedAt: string;
}

export type SafeUser = Omit<User, 'passwordHash'>;

export interface DiaryEntry {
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
  activityDate: string; // YYYY-MM-DD (UTC calendar date)
  idempotencyKey: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface GoalMilestone {
  id: string;
  goalId: string;
  title: string;
  isCompleted: boolean;
  position: number;
  createdAt: string;
}

export interface Goal {
  id: string;
  userId: string;
  title: string;
  description: string;
  category: string;
  priority: GoalPriority;
  status: GoalStatus;
  progress: number; // 0..100
  targetHours: number | null;
  deadline: string | null; // YYYY-MM-DD
  completedAt: string | null;
  milestones: GoalMilestone[];
  createdAt: string;
  updatedAt: string;
}

export interface XpLedgerEntry {
  id: string;
  userId: string;
  sourceType: XpSourceType;
  sourceId: string;
  deltaXp: number;
  reason: string;
  createdAt: string;
}

export interface RefreshTokenRecord {
  id: string;
  userId: string;
  familyId: string;
  tokenHash: string;
  expiresAt: string;
  revokedAt: string | null;
  replacedByHash: string | null;
  userAgent: string | null;
  ipAddress: string | null;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  userId: string | null;
  action: string;
  resourceType: string;
  resourceId: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}
