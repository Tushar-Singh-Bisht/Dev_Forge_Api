import {
  DiaryRepository,
  GoalRepository,
  UserRepository,
  XpLedgerRepository,
} from '../ports/repositories';
import { DiaryEntry, Difficulty, Mood, XpLedgerEntry } from '../../domain/entities';
import { NotFoundError } from '../../domain/errors';
import { formatUtcDate } from '../../domain/policies/streakPolicy';
import { computeLevelProgress, LevelProgress } from '../../domain/policies/xpPolicy';

export type AnalyticsRange = '7d' | '30d' | '90d' | '1y';

const RANGE_DAYS: Record<AnalyticsRange, number> = {
  '7d': 7,
  '30d': 30,
  '90d': 90,
  '1y': 365,
};

function addDaysUtc(baseDateStr: string, offsetDays: number): string {
  const [y, m, d] = baseDateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + offsetDays));
  return dt.toISOString().slice(0, 10);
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

export class AnalyticsService {
  constructor(
    private readonly userRepo: UserRepository,
    private readonly diaryRepo: DiaryRepository,
    private readonly goalRepo: GoalRepository,
    private readonly xpLedgerRepo: XpLedgerRepository
  ) {}

  async getDashboard(userId: string): Promise<DashboardSummary> {
    const user = await this.userRepo.findById(userId);
    if (!user) throw new NotFoundError('User');

    const [entries, goals, recentXpEvents] = await Promise.all([
      this.diaryRepo.listAllForUser(userId),
      this.goalRepo.listByUser(userId),
      this.xpLedgerRepo.listRecentByUser(userId, 10),
    ]);

    const today = formatUtcDate();
    const weekStart = addDaysUtc(today, -6);
    const monthStart = addDaysUtc(today, -29);

    let todayHours = 0;
    let weeklyHours = 0;
    let monthlyHours = 0;
    let totalHours = 0;

    const byDate = new Map<string, { hours: number; entries: number; xp: number }>();

    for (const entry of entries) {
      totalHours += entry.codingHours;
      if (entry.activityDate === today) todayHours += entry.codingHours;
      if (entry.activityDate >= weekStart && entry.activityDate <= today) {
        weeklyHours += entry.codingHours;
      }
      if (entry.activityDate >= monthStart && entry.activityDate <= today) {
        monthlyHours += entry.codingHours;
      }

      const agg = byDate.get(entry.activityDate) ?? { hours: 0, entries: 0, xp: 0 };
      agg.hours += entry.codingHours;
      agg.entries += 1;
      agg.xp += entry.xpEarned;
      byDate.set(entry.activityDate, agg);
    }

    const weeklySeries: Array<{ date: string; hours: number; entries: number; xp: number }> = [];
    for (let i = -13; i <= 0; i += 1) {
      const date = addDaysUtc(today, i);
      const agg = byDate.get(date) ?? { hours: 0, entries: 0, xp: 0 };
      weeklySeries.push({
        date,
        hours: Number(agg.hours.toFixed(2)),
        entries: agg.entries,
        xp: agg.xp,
      });
    }

    return {
      levelProgress: computeLevelProgress(user.totalXp),
      currentStreak: user.currentStreak,
      longestStreak: user.longestStreak,
      lastActiveDate: user.lastActiveDate,
      dailyHourGoal: user.dailyHourGoal,
      todayHours: Number(todayHours.toFixed(2)),
      weeklyHours: Number(weeklyHours.toFixed(2)),
      monthlyHours: Number(monthlyHours.toFixed(2)),
      totalHours: Number(totalHours.toFixed(2)),
      totalEntries: entries.length,
      activeGoalsCount: goals.filter((g) => g.status === 'active').length,
      completedGoalsCount: goals.filter((g) => g.status === 'completed').length,
      recentEntries: entries.slice(0, 5),
      weeklySeries,
      recentXpEvents,
    };
  }

  async getAnalytics(userId: string, range: AnalyticsRange = '30d'): Promise<AnalyticsReport> {
    const entries = await this.diaryRepo.listAllForUser(userId);
    const today = formatUtcDate();
    const days = RANGE_DAYS[range];
    const startDate = addDaysUtc(today, -(days - 1));
    const heatmapStart = addDaysUtc(today, -364);

    const rangeEntries = entries.filter(
      (e) => e.activityDate >= startDate && e.activityDate <= today
    );

    const dateAgg = new Map<string, { hours: number; entries: number; xp: number }>();
    const heatmapAgg = new Map<string, { hours: number; entries: number }>();
    const langAgg = new Map<string, { hours: number; entries: number }>();
    const diffAgg: Record<Difficulty, { count: number; hours: number }> = {
      easy: { count: 0, hours: 0 },
      medium: { count: 0, hours: 0 },
      hard: { count: 0, hours: 0 },
    };
    const moodAgg = new Map<Mood, { count: number; hours: number }>();

    for (const entry of entries) {
      if (entry.activityDate >= heatmapStart && entry.activityDate <= today) {
        const h = heatmapAgg.get(entry.activityDate) ?? { hours: 0, entries: 0 };
        h.hours += entry.codingHours;
        h.entries += 1;
        heatmapAgg.set(entry.activityDate, h);
      }
    }

    let totalHours = 0;
    let totalXpEarned = 0;

    for (const entry of rangeEntries) {
      totalHours += entry.codingHours;
      totalXpEarned += entry.xpEarned;

      const d = dateAgg.get(entry.activityDate) ?? { hours: 0, entries: 0, xp: 0 };
      d.hours += entry.codingHours;
      d.entries += 1;
      d.xp += entry.xpEarned;
      dateAgg.set(entry.activityDate, d);

      const langKey = entry.programmingLanguage.trim();
      const l = langAgg.get(langKey) ?? { hours: 0, entries: 0 };
      l.hours += entry.codingHours;
      l.entries += 1;
      langAgg.set(langKey, l);

      diffAgg[entry.difficulty].count += 1;
      diffAgg[entry.difficulty].hours += entry.codingHours;

      const m = moodAgg.get(entry.mood) ?? { count: 0, hours: 0 };
      m.count += 1;
      m.hours += entry.codingHours;
      moodAgg.set(entry.mood, m);
    }

    const codingHoursSeries: AnalyticsReport['codingHoursSeries'] = [];
    for (let i = -(days - 1); i <= 0; i += 1) {
      const date = addDaysUtc(today, i);
      const val = dateAgg.get(date) ?? { hours: 0, entries: 0, xp: 0 };
      codingHoursSeries.push({
        date,
        hours: Number(val.hours.toFixed(2)),
        entries: val.entries,
        xp: val.xp,
      });
    }

    const heatmap365: AnalyticsReport['heatmap365'] = [];
    for (let i = -364; i <= 0; i += 1) {
      const date = addDaysUtc(today, i);
      const val = heatmapAgg.get(date) ?? { hours: 0, entries: 0 };
      const intensity: 0 | 1 | 2 | 3 | 4 =
        val.hours === 0
          ? 0
          : val.hours < 1
            ? 1
            : val.hours < 2.5
              ? 2
              : val.hours < 4.5
                ? 3
                : 4;
      heatmap365.push({
        date,
        hours: Number(val.hours.toFixed(2)),
        entries: val.entries,
        intensity,
      });
    }

    const languageBreakdown = Array.from(langAgg.entries())
      .map(([language, stats]) => ({
        language,
        hours: Number(stats.hours.toFixed(2)),
        entries: stats.entries,
        percentage: totalHours > 0 ? Number(((stats.hours / totalHours) * 100).toFixed(1)) : 0,
      }))
      .sort((a, b) => b.hours - a.hours);

    const difficultyBreakdown = (['easy', 'medium', 'hard'] as Difficulty[]).map((difficulty) => ({
      difficulty,
      count: diffAgg[difficulty].count,
      hours: Number(diffAgg[difficulty].hours.toFixed(2)),
    }));

    const moodBreakdown = Array.from(moodAgg.entries())
      .map(([mood, stats]) => ({
        mood,
        count: stats.count,
        avgHours: Number((stats.hours / stats.count).toFixed(2)),
      }))
      .sort((a, b) => b.count - a.count);

    const activeDays = dateAgg.size;

    return {
      range,
      summary: {
        totalHours: Number(totalHours.toFixed(2)),
        totalEntries: rangeEntries.length,
        totalXpEarned,
        averageHoursPerActiveDay:
          activeDays > 0 ? Number((totalHours / activeDays).toFixed(2)) : 0,
        activeDays,
      },
      codingHoursSeries,
      languageBreakdown,
      difficultyBreakdown,
      moodBreakdown,
      heatmap365,
    };
  }
}
