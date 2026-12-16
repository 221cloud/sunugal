import type { Progress } from "./types";

export function isTestMode(value: string | string[] | undefined): boolean {
  return value === "1" || (Array.isArray(value) && value.includes("1"));
}

export function resetProgressForTest(progress: Progress): Progress {
  return {
    cauris: 0,
    streak: 0,
    lastPlayedDate: null,
    lastScore: null,
    lastScoreDate: null,
    language: progress.language,
    seenQuestionIds: [],
    successfulQuestionIds: [],
    missedQuestionIds: [],
    dailyQuestionIds: [],
    congratulationsSeen: false,
  };
}

export function unlockNextRegionForTest(progress: Progress, regionCount: number): Progress {
  const unlockedCount = Math.min(regionCount, Math.floor(Math.max(0, progress.cauris) / 50) + 1);
  if (unlockedCount >= regionCount) return progress;
  return { ...progress, cauris: unlockedCount * 50 };
}
