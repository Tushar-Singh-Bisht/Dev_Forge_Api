export type UserRole = 'user' | 'admin';
export type ExperienceLevel = 'beginner' | 'intermediate' | 'advanced' | 'senior';
export type Difficulty = 'easy' | 'medium' | 'hard';
export type Mood = 'energized' | 'focused' | 'neutral' | 'tired' | 'frustrated';
export type GoalStatus = 'active' | 'completed' | 'paused' | 'archived';
export type GoalPriority = 'low' | 'medium' | 'high';
export type AnalyticsRange = '7d' | '30d' | '90d' | '1y';

export interface SafeUser {
  id: string;
  name: string;
  email: string;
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

export interface LevelProgress {
  level: number;
  totalXp: number;
  currentLevelFloorXp: number;
  nextLevelXp: number;
  xpIntoLevel: number;
  xpRequiredForLevel: number;
  progressPercent: number;
}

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
  activityDate: string;
  createdAt: string;
  updatedAt: string;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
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
  progress: number;
  targetHours: number | null;
  deadline: string | null;
  completedAt: string | null;
  milestones: GoalMilestone[];
  loggedHours: number;
  createdAt: string;
  updatedAt: string;
}

export interface XpLedgerEntry {
  id: string;
  userId: string;
  sourceType: 'diary_entry' | 'goal_completion';
  sourceId: string;
  deltaXp: number;
  reason: string;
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

export interface DashboardSummary {
  levelProgress: LevelProgress;
  currentStreak: number;
  longestStreak: number;
  lastActiveDate: string | null;
  dailyHourGoal: number;
  todayHours: number;
  weeklyHours: number;
  monthlyHours: number;
  totalHours: number;
  totalEntries: number;
  activeGoalsCount: number;
  completedGoalsCount: number;
  recentEntries: DiaryEntry[];
  weeklySeries: Array<{ date: string; hours: number; entries: number; xp: number }>;
  recentXpEvents: XpLedgerEntry[];
}

export interface AnalyticsReport {
  range: AnalyticsRange;
  summary: {
    totalHours: number;
    totalEntries: number;
    totalXpEarned: number;
    averageHoursPerActiveDay: number;
    activeDays: number;
  };
  codingHoursSeries: Array<{ date: string; hours: number; entries: number; xp: number }>;
  languageBreakdown: Array<{ language: string; hours: number; entries: number; percentage: number }>;
  difficultyBreakdown: Array<{ difficulty: Difficulty; count: number; hours: number }>;
  moodBreakdown: Array<{ mood: Mood; count: number; avgHours: number }>;
  heatmap365: Array<{ date: string; hours: number; entries: number; intensity: 0 | 1 | 2 | 3 | 4 }>;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: Array<{ field?: string; issue: string }>;
    requestId?: string;
  };
}
