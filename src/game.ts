import questionData from "../data/questions.json";
import { regions } from "../data/regions";
import type { Progress, Question } from "./types";

export const CAURIS_PER_CORRECT_ANSWER = 10;
export const CAURIS_PER_REGION = 50;
export const DAILY_QUESTION_COUNT = 5;

export const questions = questionData as Question[];

export function shuffleChoices<T>(choices: T[], random = Math.random): T[] {
  const shuffled = [...choices];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const otherIndex = Math.floor(random() * (index + 1));
    [shuffled[index], shuffled[otherIndex]] = [shuffled[otherIndex], shuffled[index]];
  }
  return shuffled;
}

export function getReplayQuestions(
  missedQuestionIds: string[],
  pool: Question[] = questions,
): Question[] {
  const missed = new Set(missedQuestionIds);
  return shuffleChoices(pool.filter((question) => question.region !== undefined && missed.has(question.id)));
}

export function getLocalDateKey(date = new Date()): string {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function hashSeed(value: string): number {
  let seed = 2166136261;
  for (const character of value) {
    seed ^= character.charCodeAt(0);
    seed = Math.imul(seed, 16777619);
  }
  return seed >>> 0;
}

function shuffleForDay<T>(items: T[], date: Date): T[] {
  let seed = hashSeed(getLocalDateKey(date)) || 1;
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const otherIndex = seed % (index + 1);
    [shuffled[index], shuffled[otherIndex]] = [shuffled[otherIndex], shuffled[index]];
  }
  return shuffled;
}

function selectChallengeQuestions(
  eligible: Question[],
  seenQuestionIds: string[],
  date: Date,
): Question[] {
  if (eligible.length === 0) return [];
  const seen = new Set(seenQuestionIds);
  const freshFirst = shuffleForDay(eligible.filter((question) => !seen.has(question.id)), date);
  const remaining = shuffleForDay(eligible.filter((question) => seen.has(question.id)), date);
  return [...freshFirst, ...remaining].slice(0, DAILY_QUESTION_COUNT);
}

export function getDailyQuestions(
  seenQuestionIds: string[] = [],
  date = new Date(),
  pool: Question[] = questions,
  unlockedRegions: string[] = regions.map((region) => region.name),
): Question[] {
  const eligible = pool.filter((question) => question.region !== undefined && unlockedRegions.includes(question.region));
  return selectChallengeQuestions(eligible, seenQuestionIds, date);
}

export function getInfiniteQuestions(
  seenQuestionIds: string[] = [],
  date = new Date(),
  pool: Question[] = questions,
): Question[] {
  const eligible = pool.filter((question) => question.region !== undefined || question.theme === "lutte" || question.theme === "musique");
  return selectChallengeQuestions(eligible, seenQuestionIds, date);
}

export function getNextQuestionHistory(progress: Progress, dailyQuestions: Question[]): string[] {
  const unseen = dailyQuestions
    .map((question) => question.id)
    .filter((id) => !progress.seenQuestionIds.includes(id));
  const history = [...progress.seenQuestionIds, ...unseen];
  return history.length >= questions.length ? [] : history;
}

export function awardAnswer(cauris: number, isCorrect: boolean): number {
  return cauris + (isCorrect ? CAURIS_PER_CORRECT_ANSWER : 0);
}

export function getUnlockedRegionCount(cauris: number): number {
  return Math.min(regions.length, Math.floor(Math.max(0, cauris) / CAURIS_PER_REGION) + 1);
}

export function getCaurisToNextRegion(cauris: number): number | null {
  const unlockedCount = getUnlockedRegionCount(cauris);
  if (unlockedCount >= regions.length) return null;
  return unlockedCount * CAURIS_PER_REGION - Math.max(0, cauris);
}

export function isRegionUnlocked(index: number, cauris: number): boolean {
  return index >= 0 && index < getUnlockedRegionCount(cauris);
}

export function getNextStreak(
  progress: Pick<Progress, "lastPlayedDate" | "streak">,
  today = new Date(),
): number {
  const todayKey = getLocalDateKey(today);
  if (progress.lastPlayedDate === todayKey) return progress.streak;
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  return progress.lastPlayedDate === getLocalDateKey(yesterday) ? progress.streak + 1 : 1;
}

export function completeDailyQuiz(
  progress: Progress,
  dailyQuestions: Question[],
  correctQuestionIds: string[],
  today = new Date(),
): Progress {
  if (
    dailyQuestions.length !== DAILY_QUESTION_COUNT ||
    !Array.isArray(correctQuestionIds) ||
    correctQuestionIds.length > dailyQuestions.length ||
    new Set(correctQuestionIds).size !== correctQuestionIds.length ||
    correctQuestionIds.some((id) => !dailyQuestions.some((question) => question.id === id))
  ) {
    throw new Error("Le résultat du quiz quotidien est invalide.");
  }

  const newlySuccessful = correctQuestionIds.filter(
    (id) => !progress.successfulQuestionIds.includes(id),
  );
  const successfulQuestionIds = [...progress.successfulQuestionIds, ...newlySuccessful];
  const cauris = progress.cauris + newlySuccessful.length * CAURIS_PER_CORRECT_ANSWER;

  const dateKey = getLocalDateKey(today);
  return {
    ...progress,
    cauris,
    streak: getNextStreak(progress, today),
    lastPlayedDate: dateKey,
    lastScore: correctQuestionIds.length,
    lastScoreDate: dateKey,
    seenQuestionIds: getNextQuestionHistory(progress, dailyQuestions),
    successfulQuestionIds,
    dailyQuestionIds: dailyQuestions.map((question) => question.id),
    missedQuestionIds: dailyQuestions
      .map((question) => question.id)
      .filter((id) => !correctQuestionIds.includes(id)),
  };
}

export function completeReplayQuiz(
  progress: Progress,
  correctQuestionIds: string[],
): Progress {
  const validIds = new Set(questions.map((question) => question.id));
  if (
    !Array.isArray(correctQuestionIds) ||
    new Set(correctQuestionIds).size !== correctQuestionIds.length ||
    correctQuestionIds.some((id) => !validIds.has(id))
  ) {
    throw new Error("Le résultat du rejeu est invalide.");
  }

  const newlySuccessful = correctQuestionIds.filter(
    (id) => !progress.successfulQuestionIds.includes(id),
  );
  return {
    ...progress,
    cauris: progress.cauris + newlySuccessful.length * CAURIS_PER_CORRECT_ANSWER,
    successfulQuestionIds: [...progress.successfulQuestionIds, ...newlySuccessful],
    missedQuestionIds: progress.missedQuestionIds.filter((id) => !correctQuestionIds.includes(id)),
  };
}
