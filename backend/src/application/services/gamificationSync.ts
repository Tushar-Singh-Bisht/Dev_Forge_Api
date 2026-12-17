import { DbSession } from '../ports/database';
import { DiaryRepository, UserRepository, XpLedgerRepository } from '../ports/repositories';
import { User } from '../../domain/entities';
import { computeStreaks } from '../../domain/policies/streakPolicy';
import { computeLevelProgress } from '../../domain/policies/xpPolicy';

export async function syncUserGamification(
  userId: string,
  deps: {
    userRepo: UserRepository;
    diaryRepo: DiaryRepository;
    xpLedgerRepo: XpLedgerRepository;
  },
  tx: DbSession,
  referenceToday?: string
): Promise<User> {
  const [totalXp, activityDates] = await Promise.all([
    deps.xpLedgerRepo.sumForUser(userId, tx),
    deps.diaryRepo.getDistinctActivityDates(userId, tx),
  ]);

  const levelInfo = computeLevelProgress(totalXp);
  const streaks = computeStreaks(activityDates, referenceToday);

  return deps.userRepo.updateGamification(
    userId,
    {
      totalXp: levelInfo.totalXp,
      level: levelInfo.level,
      currentStreak: streaks.currentStreak,
      longestStreak: streaks.longestStreak,
      lastActiveDate: streaks.lastActiveDate,
    },
    tx
  );
}
