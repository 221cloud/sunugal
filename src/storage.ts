import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Progress } from "./types";

const STORAGE_KEY = "sunugal.progress.v1";

export const initialProgress: Progress = {
  cauris: 0,
  streak: 0,
  lastPlayedDate: null,
  language: "fr",
  seenQuestionIds: [],
};

export async function loadProgress(): Promise<Progress> {
  const saved = await AsyncStorage.getItem(STORAGE_KEY);
  if (saved === null) return initialProgress;

  const parsed: unknown = JSON.parse(saved);
  if (typeof parsed !== "object" || parsed === null) {
    throw new Error("Les données locales de Sunugal sont invalides.");
  }
  const value = parsed as Partial<Progress>;
  if (
    !Number.isInteger(value.cauris) ||
    (value.cauris ?? -1) < 0 ||
    !Number.isInteger(value.streak) ||
    (value.streak ?? -1) < 0 ||
    (value.lastPlayedDate !== null && typeof value.lastPlayedDate !== "string") ||
    (value.language !== "fr" && value.language !== "wo") ||
    !Array.isArray(value.seenQuestionIds) ||
    !value.seenQuestionIds.every((id) => typeof id === "string")
  ) {
    throw new Error("Les données locales de Sunugal sont invalides.");
  }
  return value as Progress;
}

export async function saveProgress(progress: Progress): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
}
