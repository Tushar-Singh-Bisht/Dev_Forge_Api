import { describe, expect, it } from 'vitest';
import { calculateDiaryXp, computeLevelProgress } from '../../src/domain/policies/xpPolicy';
import { computeStreaks } from '../../src/domain/policies/streakPolicy';

describe('XP & Level Policy', () => {
  it('calculates exact XP per difficulty tier', () => {
    expect(calculateDiaryXp('easy')).toBe(10);
    expect(calculateDiaryXp('medium')).toBe(20);
    expect(calculateDiaryXp('hard')).toBe(40);
  });

  it('computes progressive level boundaries accurately', () => {
    expect(computeLevelProgress(-10)).toMatchObject({ level: 1, totalXp: 0, progressPercent: 0 });
    expect(computeLevelProgress(0)).toMatchObject({
      level: 1,
      xpIntoLevel: 0,
      xpRequiredForLevel: 100,
      nextLevelXp: 100,
    });
    expect(computeLevelProgress(99)).toMatchObject({ level: 1, xpIntoLevel: 99, progressPercent: 99 });
    expect(computeLevelProgress(100)).toMatchObject({
      level: 2,
      xpIntoLevel: 0,
      xpRequiredForLevel: 200,
      nextLevelXp: 300,
    });
    expect(computeLevelProgress(300)).toMatchObject({
      level: 3,
      xpIntoLevel: 0,
      xpRequiredForLevel: 300,
      nextLevelXp: 600,
    });
  });
});

describe('Streak Policy', () => {
  it('returns zero streaks when no activity dates exist', () => {
    expect(computeStreaks([], '2026-12-17')).toEqual({
      currentStreak: 0,
      longestStreak: 0,
      lastActiveDate: null,
      isStreakAtRisk: false,
    });
  });

  it('computes active streak including today and deduplicates dates', () => {
    const res = computeStreaks(
      ['2026-12-17', '2026-12-15', '2026-12-16', '2026-12-16'],
      '2026-12-17'
    );
    expect(res).toEqual({
      currentStreak: 3,
      longestStreak: 3,
      lastActiveDate: '2026-12-17',
      isStreakAtRisk: false,
    });
  });

  it('marks streak as at-risk when last activity was yesterday', () => {
    const res = computeStreaks(['2026-12-15', '2026-12-16'], '2026-12-17');
    expect(res).toEqual({
      currentStreak: 2,
      longestStreak: 2,
      lastActiveDate: '2026-12-16',
      isStreakAtRisk: true,
    });
  });

  it('resets current streak to 0 after a missed day while preserving longestStreak', () => {
    const res = computeStreaks(
      ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-15'],
      '2026-12-17'
    );
    expect(res).toEqual({
      currentStreak: 0,
      longestStreak: 4,
      lastActiveDate: '2026-12-15',
      isStreakAtRisk: false,
    });
  });

  it('throws on invalid calendar date format', () => {
    expect(() => computeStreaks(['17-12-2026'], '2026-12-17')).toThrow();
  });
});
