export interface StreakSummary {
  currentStreak: number;
  longestStreak: number;
  lastActiveDate: string | null;
  isStreakAtRisk: boolean;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function toDayNumber(dateStr: string): number {
  if (!DATE_RE.test(dateStr)) {
    throw new Error(`Invalid calendar date format: ${dateStr}`);
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
}

export function formatUtcDate(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

/**
 * Computes deterministic current & longest streaks from arbitrary activity dates (YYYY-MM-DD).
 * A streak remains active if the user logged activity today or yesterday (1-day grace window
 * before midnight UTC rolls over).
 */
export function computeStreaks(
  activityDates: string[],
  referenceToday: string = formatUtcDate()
): StreakSummary {
  if (activityDates.length === 0) {
    return {
      currentStreak: 0,
      longestStreak: 0,
      lastActiveDate: null,
      isStreakAtRisk: false,
    };
  }

  const uniqueSorted = Array.from(new Set(activityDates)).sort();
  const dayNumbers = uniqueSorted.map(toDayNumber);

  let longestStreak = 1;
  let running = 1;

  for (let i = 1; i < dayNumbers.length; i += 1) {
    if (dayNumbers[i] === dayNumbers[i - 1] + 1) {
      running += 1;
      if (running > longestStreak) {
        longestStreak = running;
      }
    } else {
      running = 1;
    }
  }

  const lastActiveDate = uniqueSorted[uniqueSorted.length - 1];
  const lastDay = dayNumbers[dayNumbers.length - 1];
  const todayDay = toDayNumber(referenceToday);
  const gapFromToday = todayDay - lastDay;

  let currentStreak = 0;
  // If user logged today (gap=0), yesterday (gap=1), or future-dated in TZ ahead of UTC (gap=-1)
  if (gapFromToday <= 1) {
    currentStreak = 1;
    for (let i = dayNumbers.length - 2; i >= 0; i -= 1) {
      if (dayNumbers[i + 1] - dayNumbers[i] === 1) {
        currentStreak += 1;
      } else {
        break;
      }
    }
  }

  return {
    currentStreak,
    longestStreak,
    lastActiveDate,
    isStreakAtRisk: currentStreak > 0 && lastActiveDate !== referenceToday,
  };
}
