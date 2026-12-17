import crypto from 'node:crypto';
import {
  AuditLogRepository,
  DiaryRepository,
  GoalRepository,
  UpdateProfileInput,
  UserRepository,
  XpLedgerRepository,
} from '../ports/repositories';
import { AuditLog, SafeUser } from '../../domain/entities';
import { NotFoundError } from '../../domain/errors';
import { computeLevelProgress, LevelProgress } from '../../domain/policies/xpPolicy';
import { RequestMetadata, toSafeUser } from './authService';

/**
 * Neutralizes spreadsheet formula injection (CSV/Excel cells starting with =, +, -, @, \t, \r)
 * and properly quotes RFC 4180 CSV values.
 */
function toSafeCsvCell(raw: string | number | null | undefined): string {
  const str = raw === null || raw === undefined ? '' : String(raw);
  const formulaSafe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(formulaSafe)) {
    return `"${formulaSafe.replace(/"/g, '""')}"`;
  }
  return formulaSafe;
}

export class ProfileService {
  constructor(
    private readonly userRepo: UserRepository,
    private readonly diaryRepo: DiaryRepository,
    private readonly goalRepo: GoalRepository,
    private readonly xpLedgerRepo: XpLedgerRepository,
    private readonly auditLogRepo: AuditLogRepository
  ) {}

  async getProfile(userId: string): Promise<{
    user: SafeUser;
    levelProgress: LevelProgress;
    recentAuditLogs: AuditLog[];
  }> {
    const user = await this.userRepo.findById(userId);
    if (!user) throw new NotFoundError('User');

    const recentAuditLogs = await this.auditLogRepo.listByUser(userId, 20);
    return {
      user: toSafeUser(user),
      levelProgress: computeLevelProgress(user.totalXp),
      recentAuditLogs,
    };
  }

  async updateProfile(
    userId: string,
    input: UpdateProfileInput,
    meta: RequestMetadata
  ): Promise<SafeUser> {
    const updated = await this.userRepo.updateProfile(userId, input);
    await this.auditLogRepo.record({
      id: crypto.randomUUID(),
      userId,
      action: 'profile.update',
      resourceType: 'user',
      resourceId: userId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { fields: Object.keys(input) },
      createdAt: new Date().toISOString(),
    });
    return toSafeUser(updated);
  }

  async exportData(
    userId: string,
    format: 'json' | 'csv'
  ): Promise<{ contentType: string; filename: string; body: string }> {
    const user = await this.userRepo.findById(userId);
    if (!user) throw new NotFoundError('User');

    const [entries, goals, xpLedger] = await Promise.all([
      this.diaryRepo.listAllForUser(userId),
      this.goalRepo.listByUser(userId),
      this.xpLedgerRepo.listRecentByUser(userId, 500),
    ]);

    if (format === 'csv') {
      const header = [
        'id',
        'activityDate',
        'title',
        'programmingLanguage',
        'difficulty',
        'codingHours',
        'mood',
        'xpEarned',
        'tags',
        'resources',
      ].join(',');

      const rows = entries.map((e) =>
        [
          toSafeCsvCell(e.id),
          toSafeCsvCell(e.activityDate),
          toSafeCsvCell(e.title),
          toSafeCsvCell(e.programmingLanguage),
          toSafeCsvCell(e.difficulty),
          toSafeCsvCell(e.codingHours),
          toSafeCsvCell(e.mood),
          toSafeCsvCell(e.xpEarned),
          toSafeCsvCell(e.tags.join('; ')),
          toSafeCsvCell(e.resources.join('; ')),
        ].join(',')
      );

      return {
        contentType: 'text/csv; charset=utf-8',
        filename: `devforge-diary-${new Date().toISOString().slice(0, 10)}.csv`,
        body: [header, ...rows].join('\n'),
      };
    }

    return {
      contentType: 'application/json; charset=utf-8',
      filename: `devforge-export-${new Date().toISOString().slice(0, 10)}.json`,
      body: JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          profile: toSafeUser(user),
          diaryEntries: entries,
          goals,
          xpLedger,
        },
        null,
        2
      ),
    };
  }
}
