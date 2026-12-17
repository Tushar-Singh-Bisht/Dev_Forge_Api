import { Difficulty } from '../entities';

export const DIFFICULTY_XP: Record<Difficulty, number> = {
  easy: 10,
  medium: 20,
  hard: 40,
};

export const GOAL_COMPLETION_XP = 50;

export interface LevelProgress {
  level: number;
  totalXp: number;
  currentLevelFloorXp: number;
  nextLevelXp: number;
  xpIntoLevel: number;
  xpRequiredForLevel: number;
  progressPercent: number;
}

export function calculateDiaryXp(difficulty: Difficulty): number {
  return DIFFICULTY_XP[difficulty];
}

/**
 * Progressive level curve:
 * - Level 1: 0 .. 99 XP (100 XP to reach Level 2)
 * - Level 2: 100 .. 299 XP (200 XP to reach Level 3)
 * - Level L requires (100 * L) XP to advance to L + 1.
 */
export function computeLevelProgress(rawXp: number): LevelProgress {
  const totalXp = Math.max(0, Math.floor(rawXp));
  let level = 1;
  let floorXp = 0;

  while (true) {
    const needed = 100 * level;
    if (totalXp < floorXp + needed) {
      const xpIntoLevel = totalXp - floorXp;
      const progressPercent = Math.min(100, Math.round((xpIntoLevel / needed) * 100));
      return {
        level,
        totalXp,
        currentLevelFloorXp: floorXp,
        nextLevelXp: floorXp + needed,
        xpIntoLevel,
        xpRequiredForLevel: needed,
        progressPercent,
      };
    }
    floorXp += needed;
    level += 1;
  }
}
