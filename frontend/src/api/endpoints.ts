import { apiClient } from './client';
import {
  AnalyticsRange,
  AnalyticsReport,
  AuditLog,
  DashboardSummary,
  DiaryEntry,
  Difficulty,
  ExperienceLevel,
  Goal,
  GoalPriority,
  GoalStatus,
  LevelProgress,
  Mood,
  PaginatedResult,
  SafeUser,
} from '../types/api';

export interface AuthResponse {
  user: SafeUser;
  accessToken: string;
  refreshToken: string;
  expiresInSeconds: number;
}

export const authApi = {
  async register(payload: {
    name: string;
    email: string;
    password: string;
    experienceLevel?: ExperienceLevel;
    favoriteStack?: string[];
  }): Promise<AuthResponse> {
    const { data } = await apiClient.post<AuthResponse>('/auth/register', payload);
    return data;
  },

  async login(payload: { email: string; password: string }): Promise<AuthResponse> {
    const { data } = await apiClient.post<AuthResponse>('/auth/login', payload);
    return data;
  },

  async refresh(refreshToken?: string): Promise<AuthResponse> {
    const { data } = await apiClient.post<AuthResponse>('/auth/refresh', { refreshToken });
    return data;
  },

  async logout(refreshToken?: string): Promise<void> {
    await apiClient.post('/auth/logout', { refreshToken });
  },

  async logoutAll(): Promise<void> {
    await apiClient.post('/auth/logout-all');
  },

  async changePassword(payload: { currentPassword: string; newPassword: string }): Promise<void> {
    await apiClient.post('/auth/change-password', payload);
  },

  async me(): Promise<{ user: SafeUser }> {
    const { data } = await apiClient.get<{ user: SafeUser }>('/auth/me');
    return data;
  },
};

export interface DiaryQueryParams {
  search?: string;
  language?: string;
  difficulty?: Difficulty;
  mood?: Mood;
  tag?: string;
  goalId?: string;
  sortBy?: 'activityDate' | 'createdAt' | 'codingHours' | 'xpEarned';
  sortOrder?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

export interface UpsertDiaryPayload {
  title: string;
  description: string;
  programmingLanguage: string;
  difficulty: Difficulty;
  codingHours: number;
  mood: Mood;
  tags: string[];
  resources: string[];
  goalId?: string | null;
  activityDate?: string;
  idempotencyKey?: string;
}

export const diaryApi = {
  async list(params: DiaryQueryParams): Promise<PaginatedResult<DiaryEntry>> {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== '')
    );
    const { data } = await apiClient.get<PaginatedResult<DiaryEntry>>('/diary', {
      params: cleanParams,
    });
    return data;
  },

  async create(
    payload: UpsertDiaryPayload
  ): Promise<{ entry: DiaryEntry; user: SafeUser; deduplicated: boolean }> {
    const { data } = await apiClient.post('/diary', payload);
    return data;
  },

  async update(
    id: string,
    payload: Partial<UpsertDiaryPayload>
  ): Promise<{ entry: DiaryEntry; user: SafeUser }> {
    const { data } = await apiClient.put(`/diary/${id}`, payload);
    return data;
  },

  async remove(id: string): Promise<{ user: SafeUser }> {
    const { data } = await apiClient.delete(`/diary/${id}`);
    return data;
  },
};

export const goalsApi = {
  async list(filter?: { status?: GoalStatus; priority?: GoalPriority }): Promise<Goal[]> {
    const cleanParams = filter
      ? Object.fromEntries(
          Object.entries(filter).filter(([, v]) => v !== undefined && String(v) !== '')
        )
      : undefined;
    const { data } = await apiClient.get<{ goals: Goal[] }>('/goals', { params: cleanParams });
    return data.goals;
  },

  async create(payload: {
    title: string;
    description?: string;
    category?: string;
    priority?: GoalPriority;
    targetHours?: number | null;
    deadline?: string | null;
    milestones?: string[];
  }): Promise<Goal> {
    const { data } = await apiClient.post<{ goal: Goal }>('/goals', payload);
    return data.goal;
  },

  async update(
    id: string,
    payload: {
      title?: string;
      description?: string;
      category?: string;
      priority?: GoalPriority;
      status?: GoalStatus;
      progress?: number;
      targetHours?: number | null;
      deadline?: string | null;
    }
  ): Promise<{ goal: Goal; user: SafeUser; bonusAwarded: boolean }> {
    const { data } = await apiClient.put(`/goals/${id}`, payload);
    return data;
  },

  async remove(id: string): Promise<void> {
    await apiClient.delete(`/goals/${id}`);
  },

  async addMilestone(goalId: string, title: string): Promise<Goal> {
    const { data } = await apiClient.post<{ goal: Goal }>(`/goals/${goalId}/milestones`, { title });
    return data.goal;
  },

  async toggleMilestone(
    goalId: string,
    milestoneId: string,
    isCompleted: boolean
  ): Promise<{ goal: Goal; user: SafeUser; bonusAwarded: boolean }> {
    const { data } = await apiClient.patch(`/goals/${goalId}/milestones/${milestoneId}`, {
      isCompleted,
    });
    return data;
  },

  async deleteMilestone(goalId: string, milestoneId: string): Promise<Goal> {
    const { data } = await apiClient.delete<{ goal: Goal }>(
      `/goals/${goalId}/milestones/${milestoneId}`
    );
    return data.goal;
  },
};

export const analyticsApi = {
  async getDashboard(): Promise<DashboardSummary> {
    const { data } = await apiClient.get<{ dashboard: DashboardSummary }>('/dashboard');
    return data.dashboard;
  },

  async getAnalytics(range: AnalyticsRange): Promise<AnalyticsReport> {
    const { data } = await apiClient.get<{ analytics: AnalyticsReport }>('/analytics', {
      params: { range },
    });
    return data.analytics;
  },
};

export const profileApi = {
  async getProfile(): Promise<{
    user: SafeUser;
    levelProgress: LevelProgress;
    recentAuditLogs: AuditLog[];
  }> {
    const { data } = await apiClient.get('/profile');
    return data;
  },

  async updateProfile(payload: {
    name?: string;
    bio?: string;
    githubUrl?: string | null;
    linkedinUrl?: string | null;
    favoriteStack?: string[];
    experienceLevel?: ExperienceLevel;
    dailyHourGoal?: number;
  }): Promise<SafeUser> {
    const { data } = await apiClient.put<{ user: SafeUser }>('/profile', payload);
    return data.user;
  },

  async downloadExport(format: 'json' | 'csv'): Promise<Blob> {
    const { data } = await apiClient.get('/profile/export', {
      params: { format },
      responseType: 'blob',
    });
    return data as Blob;
  },
};
