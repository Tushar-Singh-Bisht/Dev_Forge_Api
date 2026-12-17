import crypto from 'node:crypto';
import { DatabaseClient, DbSession } from '../ports/database';
import {
  AuditLogRepository,
  DiaryRepository,
  GoalRepository,
  UserRepository,
  XpLedgerRepository,
} from '../ports/repositories';
import { Goal, GoalMilestone, GoalPriority, GoalStatus, SafeUser } from '../../domain/entities';
import { NotFoundError, ValidationError } from '../../domain/errors';
import { GOAL_COMPLETION_XP } from '../../domain/policies/xpPolicy';
import { RequestMetadata, toSafeUser } from './authService';
import { syncUserGamification } from './gamificationSync';

export interface EnrichedGoal extends Goal {
  loggedHours: number;
}

export interface CreateGoalDto {
  title: string;
  description?: string;
  category?: string;
  priority?: GoalPriority;
  targetHours?: number | null;
  deadline?: string | null;
  milestones?: string[];
}

export interface UpdateGoalDto {
  title?: string;
  description?: string;
  category?: string;
  priority?: GoalPriority;
  status?: GoalStatus;
  progress?: number;
  targetHours?: number | null;
  deadline?: string | null;
}

export class GoalService {
  constructor(
    private readonly db: DatabaseClient,
    private readonly goalRepo: GoalRepository,
    private readonly diaryRepo: DiaryRepository,
    private readonly userRepo: UserRepository,
    private readonly xpLedgerRepo: XpLedgerRepository,
    private readonly auditLogRepo: AuditLogRepository
  ) {}

  async create(
    userId: string,
    dto: CreateGoalDto,
    meta: RequestMetadata
  ): Promise<EnrichedGoal> {
    const now = new Date().toISOString();
    const goalId = crypto.randomUUID();
    const milestones = (dto.milestones ?? [])
      .map((m) => m.trim())
      .filter(Boolean)
      .map((title, idx) => ({
        id: crypto.randomUUID(),
        title,
        isCompleted: false,
        position: idx,
      }));

    const goal = await this.db.transaction(async (tx) => {
      const created = await this.goalRepo.create(
        {
          id: goalId,
          userId,
          title: dto.title.trim(),
          description: (dto.description ?? '').trim(),
          category: (dto.category ?? 'general').trim(),
          priority: dto.priority ?? 'medium',
          status: 'active',
          progress: 0,
          targetHours: dto.targetHours ?? null,
          deadline: dto.deadline ?? null,
          milestones,
          createdAt: now,
        },
        tx
      );

      await this.auditLogRepo.record(
        {
          id: crypto.randomUUID(),
          userId,
          action: 'goal.create',
          resourceType: 'goal',
          resourceId: created.id,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
          metadata: { title: created.title },
          createdAt: now,
        },
        tx
      );

      return created;
    });

    return { ...goal, loggedHours: 0 };
  }

  async list(
    userId: string,
    filter?: { status?: GoalStatus; priority?: GoalPriority }
  ): Promise<EnrichedGoal[]> {
    const [goals, entries] = await Promise.all([
      this.goalRepo.listByUser(userId, filter),
      this.diaryRepo.listAllForUser(userId),
    ]);

    const hoursByGoal = new Map<string, number>();
    for (const entry of entries) {
      if (entry.goalId) {
        hoursByGoal.set(entry.goalId, (hoursByGoal.get(entry.goalId) ?? 0) + entry.codingHours);
      }
    }

    return goals.map((goal) => ({
      ...goal,
      loggedHours: Number((hoursByGoal.get(goal.id) ?? 0).toFixed(2)),
    }));
  }

  async getById(userId: string, goalId: string): Promise<EnrichedGoal> {
    const goal = await this.goalRepo.findById(goalId, userId);
    if (!goal) throw new NotFoundError('Goal');
    const loggedHours = await this.diaryRepo.getCodingHoursForGoal(goalId, userId);
    return { ...goal, loggedHours: Number(loggedHours.toFixed(2)) };
  }

  async update(
    userId: string,
    goalId: string,
    dto: UpdateGoalDto,
    meta: RequestMetadata
  ): Promise<{ goal: EnrichedGoal; user: SafeUser; bonusAwarded: boolean }> {
    const existing = await this.goalRepo.findById(goalId, userId);
    if (!existing) throw new NotFoundError('Goal');

    const now = new Date().toISOString();
    let nextStatus = dto.status ?? existing.status;
    let nextProgress = dto.progress ?? existing.progress;

    if (dto.status === 'completed' && dto.progress === undefined) {
      nextProgress = 100;
    } else if (dto.progress === 100 && dto.status === undefined && existing.status === 'active') {
      nextStatus = 'completed';
    }

    if (nextProgress < 0 || nextProgress > 100) {
      throw new ValidationError('Progress must be between 0 and 100');
    }

    const completedAt =
      nextStatus === 'completed' ? existing.completedAt ?? now : dto.status ? null : existing.completedAt;

    const { goal, user, bonusAwarded } = await this.db.transaction(async (tx) => {
      const updated = await this.goalRepo.update(
        goalId,
        userId,
        {
          title: dto.title?.trim(),
          description: dto.description?.trim(),
          category: dto.category?.trim(),
          priority: dto.priority,
          status: nextStatus,
          progress: nextProgress,
          targetHours: dto.targetHours,
          deadline: dto.deadline,
          completedAt,
        },
        now,
        tx
      );

      const awarded = await this.maybeAwardCompletionBonus(
        userId,
        updated,
        now,
        tx
      );

      const syncedUser = awarded
        ? await syncUserGamification(
            userId,
            { userRepo: this.userRepo, diaryRepo: this.diaryRepo, xpLedgerRepo: this.xpLedgerRepo },
            tx
          )
        : await this.userRepo.findById(userId, tx);

      if (!syncedUser) throw new NotFoundError('User');

      await this.auditLogRepo.record(
        {
          id: crypto.randomUUID(),
          userId,
          action: 'goal.update',
          resourceType: 'goal',
          resourceId: goalId,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
          metadata: { status: nextStatus, progress: nextProgress, bonusAwarded: awarded },
          createdAt: now,
        },
        tx
      );

      return { goal: updated, user: syncedUser, bonusAwarded: awarded };
    });

    const loggedHours = await this.diaryRepo.getCodingHoursForGoal(goalId, userId);
    return { goal: { ...goal, loggedHours }, user: toSafeUser(user), bonusAwarded };
  }

  async delete(userId: string, goalId: string, meta: RequestMetadata): Promise<void> {
    const existing = await this.goalRepo.findById(goalId, userId);
    if (!existing) throw new NotFoundError('Goal');

    const now = new Date().toISOString();
    await this.db.transaction(async (tx) => {
      await this.goalRepo.delete(goalId, userId, tx);
      await this.auditLogRepo.record(
        {
          id: crypto.randomUUID(),
          userId,
          action: 'goal.delete',
          resourceType: 'goal',
          resourceId: goalId,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
          metadata: { title: existing.title },
          createdAt: now,
        },
        tx
      );
    });
  }

  async addMilestone(userId: string, goalId: string, title: string): Promise<EnrichedGoal> {
    const goal = await this.goalRepo.findById(goalId, userId);
    if (!goal) throw new NotFoundError('Goal');

    const now = new Date().toISOString();
    const nextPos =
      goal.milestones.length > 0
        ? Math.max(...goal.milestones.map((m) => m.position)) + 1
        : 0;

    await this.db.transaction(async (tx) => {
      const created: Omit<GoalMilestone, 'goalId'> = {
        id: crypto.randomUUID(),
        title: title.trim(),
        isCompleted: false,
        position: nextPos,
        createdAt: now,
      };
      await this.goalRepo.addMilestone(goalId, created, tx);
      const updatedGoal = await this.goalRepo.findById(goalId, userId, tx);
      if (updatedGoal) {
        await this.recomputeProgressFromMilestones(userId, updatedGoal, now, tx);
      }
    });

    return this.getById(userId, goalId);
  }

  async toggleMilestone(
    userId: string,
    goalId: string,
    milestoneId: string,
    isCompleted: boolean
  ): Promise<{ goal: EnrichedGoal; user: SafeUser; bonusAwarded: boolean }> {
    const goal = await this.goalRepo.findById(goalId, userId);
    if (!goal) throw new NotFoundError('Goal');

    const now = new Date().toISOString();
    const { user, bonusAwarded } = await this.db.transaction(async (tx) => {
      const updatedMilestone = await this.goalRepo.toggleMilestone(
        milestoneId,
        goalId,
        isCompleted,
        tx
      );
      if (!updatedMilestone) throw new NotFoundError('Milestone');

      const refreshed = await this.goalRepo.findById(goalId, userId, tx);
      let awarded = false;
      if (refreshed) {
        const syncedGoal = await this.recomputeProgressFromMilestones(userId, refreshed, now, tx);
        awarded = await this.maybeAwardCompletionBonus(userId, syncedGoal, now, tx);
      }

      const syncedUser = awarded
        ? await syncUserGamification(
            userId,
            { userRepo: this.userRepo, diaryRepo: this.diaryRepo, xpLedgerRepo: this.xpLedgerRepo },
            tx
          )
        : await this.userRepo.findById(userId, tx);

      if (!syncedUser) throw new NotFoundError('User');
      return { user: syncedUser, bonusAwarded: awarded };
    });

    const enriched = await this.getById(userId, goalId);
    return { goal: enriched, user: toSafeUser(user), bonusAwarded };
  }

  async deleteMilestone(userId: string, goalId: string, milestoneId: string): Promise<EnrichedGoal> {
    const goal = await this.goalRepo.findById(goalId, userId);
    if (!goal) throw new NotFoundError('Goal');

    const now = new Date().toISOString();
    await this.db.transaction(async (tx) => {
      const deleted = await this.goalRepo.deleteMilestone(milestoneId, goalId, tx);
      if (!deleted) throw new NotFoundError('Milestone');
      const refreshed = await this.goalRepo.findById(goalId, userId, tx);
      if (refreshed && refreshed.milestones.length > 0) {
        await this.recomputeProgressFromMilestones(userId, refreshed, now, tx);
      }
    });

    return this.getById(userId, goalId);
  }

  private async recomputeProgressFromMilestones(
    userId: string,
    goal: Goal,
    now: string,
    tx: DbSession
  ): Promise<Goal> {
    if (goal.milestones.length === 0) return goal;
    const completedCount = goal.milestones.filter((m) => m.isCompleted).length;
    const progress = Math.round((completedCount / goal.milestones.length) * 100);
    const status: GoalStatus =
      progress === 100
        ? 'completed'
        : goal.status === 'completed'
          ? 'active'
          : goal.status;
    const completedAt = status === 'completed' ? goal.completedAt ?? now : null;

    return this.goalRepo.update(
      goal.id,
      userId,
      { progress, status, completedAt },
      now,
      tx
    );
  }

  private async maybeAwardCompletionBonus(
    userId: string,
    goal: Goal,
    now: string,
    tx: DbSession
  ): Promise<boolean> {
    if (goal.status !== 'completed') return false;
    const alreadyAwarded = await this.xpLedgerRepo.hasRewardForSource(
      userId,
      'goal_completion',
      goal.id,
      tx
    );
    if (alreadyAwarded) return false;

    await this.xpLedgerRepo.append(
      {
        id: crypto.randomUUID(),
        userId,
        sourceType: 'goal_completion',
        sourceId: goal.id,
        deltaXp: GOAL_COMPLETION_XP,
        reason: `Completed learning goal: ${goal.title}`,
        createdAt: now,
      },
      tx
    );
    return true;
  }
}
