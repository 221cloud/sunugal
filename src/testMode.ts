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


/** Selects a random test challenge, avoiding the previous combination when possible. */
export function getTestQuestions<T extends { id: string; region?: string }>(
  pool: T[], region?: string, previousIds: string[] = [], random = Math.random,
): T[] {
  const eligible = pool.filter((question) => question.region !== undefined && (!region || question.region === region));
  if (eligible.length === 0) return [];
  const count = Math.min(5, eligible.length);
  const previous = [...previousIds].sort().join("|");
  const shuffle = () => {
    const values = [...eligible];
    for (let index = values.length - 1; index > 0; index -= 1) {
      const otherIndex = Math.floor(random() * (index + 1));
      [values[index], values[otherIndex]] = [values[otherIndex], values[index]];
    }
    return values.slice(0, count);
  };
  let selected = shuffle();
  for (let attempt = 0; attempt < 12 && count < eligible.length && selected.map((q) => q.id).sort().join("|") === previous; attempt += 1) {
    selected = shuffle();
  }
  if (count < eligible.length && selected.map((q) => q.id).sort().join("|") === previous) {
    const replacement = eligible.find((question) => !selected.some((item) => item.id === question.id));
    if (replacement) selected = [...selected.slice(0, count - 1), replacement];
  } else if (count === eligible.length && selected.map((q) => q.id).sort().join("|") === previous) {
    selected = [...selected.slice(1), selected[0]];
  }
  return selected;
}
