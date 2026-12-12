import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Progress } from "./types";

const STORAGE_KEY = "sunugal.progress.v1";

export const initialProgress: Progress = {
  cauris: 0,
  streak: 0,
  lastPlayedDate: null,
  lastScore: null,
  lastScoreDate: null,
  language: "fr",
  seenQuestionIds: [],
  successfulQuestionIds: [],
  missedQuestionIds: [],
  dailyQuestionIds: [],
  congratulationsSeen: false,
};

export async function loadProgress(): Promise<Progress> {
  const saved = await AsyncStorage.getItem(STORAGE_KEY);
  if (saved === null) return initialProgress;

  const parsed: unknown = JSON.parse(saved);
  if (typeof parsed !== "object" || parsed === null) {
    throw new Error("Les données locales de Sunugal sont invalides.");
  }
  const value = parsed as Partial<Progress>;
  const lastScore = value.lastScore ?? null;
  const lastScoreDate = value.lastScoreDate ?? null;
  const successfulQuestionIds = value.successfulQuestionIds ?? [];
  const missedQuestionIds = value.missedQuestionIds ?? [];
  const dailyQuestionIds = value.dailyQuestionIds ?? [];
  const congratulationsSeen = value.congratulationsSeen ?? false;
  if (
    !Number.isInteger(value.cauris) ||
    (value.cauris ?? -1) < 0 ||
    !Number.isInteger(value.streak) ||
    (value.streak ?? -1) < 0 ||
    (value.lastPlayedDate !== null && typeof value.lastPlayedDate !== "string") ||
    (lastScore !== null &&
      (!Number.isInteger(lastScore) || lastScore < 0 || lastScore > 5)) ||
    (lastScoreDate !== null && typeof lastScoreDate !== "string") ||
    (value.language !== "fr" && value.language !== "wo") ||
    !Array.isArray(value.seenQuestionIds) ||
    !value.seenQuestionIds.every((id) => typeof id === "string") ||
    !Array.isArray(successfulQuestionIds) ||
    !successfulQuestionIds.every((id) => typeof id === "string") ||
    !Array.isArray(missedQuestionIds) ||
    !missedQuestionIds.every((id) => typeof id === "string") ||
    !Array.isArray(dailyQuestionIds) ||
    !dailyQuestionIds.every((id) => typeof id === "string") ||
    typeof congratulationsSeen !== "boolean"
  ) {
    throw new Error("Les données locales de Sunugal sont invalides.");
  }
  const migrated: Progress = {
    ...value,
    lastScore,
    lastScoreDate,
    successfulQuestionIds,
    missedQuestionIds,
    dailyQuestionIds,
    congratulationsSeen,
  } as Progress;
  if (
    value.missedQuestionIds === undefined ||
    value.dailyQuestionIds === undefined ||
    value.congratulationsSeen === undefined
  ) {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
  }
  return migrated;
}

export async function saveProgress(progress: Progress): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
}
