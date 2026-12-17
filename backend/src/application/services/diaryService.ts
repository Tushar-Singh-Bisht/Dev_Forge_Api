import crypto from 'node:crypto';
import { DatabaseClient } from '../ports/database';
import {
  AuditLogRepository,
  DiaryListQuery,
  DiaryRepository,
  GoalRepository,
  PaginatedResult,
  UserRepository,
  XpLedgerRepository,
} from '../ports/repositories';
import { DiaryEntry, Difficulty, Mood, SafeUser } from '../../domain/entities';
import { NotFoundError } from '../../domain/errors';
import { calculateDiaryXp } from '../../domain/policies/xpPolicy';
import { formatUtcDate } from '../../domain/policies/streakPolicy';
import { toSafeUser, RequestMetadata } from './authService';
import { syncUserGamification } from './gamificationSync';

export interface CreateDiaryDto {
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
  idempotencyKey?: string | null;
}

export interface UpdateDiaryDto {
  title?: string;
  description?: string;
  programmingLanguage?: string;
  difficulty?: Difficulty;
  codingHours?: number;
  mood?: Mood;
  tags?: string[];
  resources?: string[];
  goalId?: string | null;
  activityDate?: string;
}

export class DiaryService {
  constructor(
    private readonly db: DatabaseClient,
    private readonly diaryRepo: DiaryRepository,
    private readonly goalRepo: GoalRepository,
    private readonly userRepo: UserRepository,
    private readonly xpLedgerRepo: XpLedgerRepository,
    private readonly auditLogRepo: AuditLogRepository
  ) {}

  async create(
    userId: string,
    dto: CreateDiaryDto,
    meta: RequestMetadata
  ): Promise<{ entry: DiaryEntry; user: SafeUser; deduplicated: boolean }> {
    const idempotencyKey = dto.idempotencyKey?.trim() || null;

    if (idempotencyKey) {
      const existing = await this.diaryRepo.findByIdempotencyKey(userId, idempotencyKey);
      if (existing) {
        const user = await this.userRepo.findById(userId);
        if (!user) throw new NotFoundError('User');
        return { entry: existing, user: toSafeUser(user), deduplicated: true };
      }
    }

    if (dto.goalId) {
      const goal = await this.goalRepo.findById(dto.goalId, userId);
      if (!goal) {
        throw new NotFoundError('Linked goal');
      }
    }

    const now = new Date().toISOString();
    const activityDate = dto.activityDate ?? formatUtcDate();
    const xpEarned = calculateDiaryXp(dto.difficulty);
    const entryId = crypto.randomUUID();

    const { entry, updatedUser } = await this.db.transaction(async (tx) => {
      const created = await this.diaryRepo.create(
        {
          id: entryId,
          userId,
          goalId: dto.goalId ?? null,
          title: dto.title.trim(),
          description: dto.description.trim(),
          programmingLanguage: dto.programmingLanguage.trim(),
          difficulty: dto.difficulty,
          codingHours: dto.codingHours,
          mood: dto.mood,
          tags: dto.tags.map((t) => t.trim()).filter(Boolean),
          resources: dto.resources.map((r) => r.trim()).filter(Boolean),
          xpEarned,
          activityDate,
          idempotencyKey,
          createdAt: now,
        },
        tx
      );

      await this.xpLedgerRepo.append(
        {
          id: crypto.randomUUID(),
          userId,
          sourceType: 'diary_entry',
          sourceId: created.id,
          deltaXp: xpEarned,
          reason: `Logged ${dto.difficulty} diary entry: ${created.title}`,
          createdAt: now,
        },
        tx
      );

      const syncedUser = await syncUserGamification(
        userId,
        { userRepo: this.userRepo, diaryRepo: this.diaryRepo, xpLedgerRepo: this.xpLedgerRepo },
        tx
      );

      await this.auditLogRepo.record(
        {
          id: crypto.randomUUID(),
          userId,
          action: 'diary.create',
          resourceType: 'diary_entry',
          resourceId: created.id,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
          metadata: { difficulty: dto.difficulty, xpEarned, activityDate },
          createdAt: now,
        },
        tx
      );

      return { entry: created, updatedUser: syncedUser };
    });

    return { entry, user: toSafeUser(updatedUser), deduplicated: false };
  }

  async getById(userId: string, entryId: string): Promise<DiaryEntry> {
    const entry = await this.diaryRepo.findById(entryId, userId);
    if (!entry) throw new NotFoundError('Diary entry');
    return entry;
  }

  async list(query: DiaryListQuery): Promise<PaginatedResult<DiaryEntry>> {
    return this.diaryRepo.list(query);
  }

  async update(
    userId: string,
    entryId: string,
    dto: UpdateDiaryDto,
    meta: RequestMetadata
  ): Promise<{ entry: DiaryEntry; user: SafeUser }> {
    const existing = await this.diaryRepo.findById(entryId, userId);
    if (!existing) throw new NotFoundError('Diary entry');

    if (dto.goalId) {
      const goal = await this.goalRepo.findById(dto.goalId, userId);
      if (!goal) throw new NotFoundError('Linked goal');
    }

    const now = new Date().toISOString();
    const nextDifficulty = dto.difficulty ?? existing.difficulty;
    const nextXp = calculateDiaryXp(nextDifficulty);
    const xpDelta = nextXp - existing.xpEarned;

    const { entry, updatedUser } = await this.db.transaction(async (tx) => {
      const updated = await this.diaryRepo.update(
        entryId,
        userId,
        {
          goalId: dto.goalId,
          title: dto.title?.trim(),
          description: dto.description?.trim(),
          programmingLanguage: dto.programmingLanguage?.trim(),
          difficulty: dto.difficulty,
          codingHours: dto.codingHours,
          mood: dto.mood,
          tags: dto.tags?.map((t) => t.trim()).filter(Boolean),
          resources: dto.resources?.map((r) => r.trim()).filter(Boolean),
          xpEarned: nextXp,
          activityDate: dto.activityDate,
        },
        now,
        tx
      );

      if (xpDelta !== 0) {
        await this.xpLedgerRepo.append(
          {
            id: crypto.randomUUID(),
            userId,
            sourceType: 'diary_entry',
            sourceId: entryId,
            deltaXp: xpDelta,
            reason: `Adjusted XP for diary entry (${existing.difficulty} -> ${nextDifficulty})`,
            createdAt: now,
          },
          tx
        );
      }

      const syncedUser = await syncUserGamification(
        userId,
        { userRepo: this.userRepo, diaryRepo: this.diaryRepo, xpLedgerRepo: this.xpLedgerRepo },
        tx
      );

      await this.auditLogRepo.record(
        {
          id: crypto.randomUUID(),
          userId,
          action: 'diary.update',
          resourceType: 'diary_entry',
          resourceId: entryId,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
          metadata: { xpDelta },
          createdAt: now,
        },
        tx
      );

      return { entry: updated, updatedUser: syncedUser };
    });

    return { entry, user: toSafeUser(updatedUser) };
  }

  async delete(
    userId: string,
    entryId: string,
    meta: RequestMetadata
  ): Promise<{ user: SafeUser }> {
    const existing = await this.diaryRepo.findById(entryId, userId);
    if (!existing) throw new NotFoundError('Diary entry');

    const now = new Date().toISOString();
    const updatedUser = await this.db.transaction(async (tx) => {
      await this.diaryRepo.softDelete(entryId, userId, now, tx);

      if (existing.xpEarned > 0) {
        await this.xpLedgerRepo.append(
          {
            id: crypto.randomUUID(),
            userId,
            sourceType: 'diary_entry',
            sourceId: entryId,
            deltaXp: -existing.xpEarned,
            reason: `Reversed XP for deleted diary entry: ${existing.title}`,
            createdAt: now,
          },
          tx
        );
      }

      const synced = await syncUserGamification(
        userId,
        { userRepo: this.userRepo, diaryRepo: this.diaryRepo, xpLedgerRepo: this.xpLedgerRepo },
        tx
      );

      await this.auditLogRepo.record(
        {
          id: crypto.randomUUID(),
          userId,
          action: 'diary.delete',
          resourceType: 'diary_entry',
          resourceId: entryId,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
          metadata: { reversedXp: existing.xpEarned },
          createdAt: now,
        },
        tx
      );

      return synced;
    });

    return { user: toSafeUser(updatedUser) };
  }
}
