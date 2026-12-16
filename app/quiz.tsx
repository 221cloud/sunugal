import { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  ActivityIndicator,
  Pressable,
  Share,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { getTestQuestions, isTestMode } from "../src/testMode";
import { SafeAreaView } from "react-native-safe-area-context";
import { regions } from "../data/regions";
import {
  CAURIS_PER_CORRECT_ANSWER,
  completeDailyQuiz,
  completeReplayQuiz,
  DAILY_QUESTION_COUNT,
  getDailyQuestions,
  getLocalDateKey,
  getReplayQuestions,
  getUnlockedRegionCount,
  questions as questionPool,
  shuffleChoices,
} from "../src/game";
import { labels } from "../src/i18n";
import { loadProgress, saveProgress } from "../src/storage";
import type { Progress, Question } from "../src/types";

const colors = {
  green: "#087B5D",
  darkGreen: "#064F40",
  cream: "#F7F3E9",
  ink: "#183A31",
  muted: "#77877F",
  lime: "#E6EF77",
  coral: "#E27F67",
  white: "#FFFFFF",
  paleGreen: "#E5F2EC",
  paleCoral: "#FBE8E2",
};

type QuizSession = {
  progress: Progress;
  questions: Question[];
};

type QuizPhase = "question" | "review" | "saving" | "save-error" | "complete";

export default function QuizScreen() {
  const router = useRouter();
  const { mode, test, region } = useLocalSearchParams<{ mode?: string; test?: string | string[]; region?: string | string[] }>();
  const testRegion = Array.isArray(region) ? region[0] : region;
  const testMode = isTestMode(test);
  const isReplay = mode === "replay";
  const isInfinite = mode === "infinite";
  const [session, setSession] = useState<QuizSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [completedToday, setCompletedToday] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [correctQuestionIds, setCorrectQuestionIds] = useState<string[]>([]);
  const [phase, setPhase] = useState<QuizPhase>("question");
  const [pendingProgress, setPendingProgress] = useState<Progress | null>(null);

  useEffect(() => {
    let active = true;
    loadProgress()
      .then(async (progress) => {
        if (!active) return;
        if (!isReplay && !testMode && progress.lastPlayedDate === getLocalDateKey()) {
          setSession({ progress, questions: [] });
          setCompletedToday(true);
          return;
        }
        const unlockedRegionNames = (isInfinite
          ? regions
          : regions.slice(0, getUnlockedRegionCount(progress.cauris)))
          .map((region) => region.name);
        let selectedQuestions: Question[];
        if (testMode) {
          const storageKey = `sunugal.test.lastChallenge.${testRegion || "all"}`;
          const savedIds = await AsyncStorage.getItem(storageKey);
          const previousIds: string[] = savedIds ? JSON.parse(savedIds) : [];
          selectedQuestions = getTestQuestions(questionPool, testRegion, previousIds);
          await AsyncStorage.setItem(storageKey, JSON.stringify(selectedQuestions.map((item) => item.id)));
        } else {
          selectedQuestions = isReplay
            ? getReplayQuestions(progress.missedQuestionIds)
            : getDailyQuestions(progress.seenQuestionIds, new Date(), undefined, unlockedRegionNames);
        }
        const questions = selectedQuestions.map((question) => ({
          ...question,
          choix: shuffleChoices(question.choix),
        }));
        if (questions.length === 0) {
          setSession({ progress, questions: [] });
          setCompletedToday(isReplay);
          return;
        }
        setSession({ progress, questions });
      })
      .catch(() => {
        if (active) setLoadError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isReplay, testMode, testRegion]);

  const text = labels[session?.progress.language ?? "fr"];
  const question = session?.questions[currentIndex];
  const isLastQuestion = session !== null && currentIndex === session.questions.length - 1;
  const caurisEarned = session === null
    ? 0
    : correctQuestionIds.filter(
      (id) => !session.progress.successfulQuestionIds.includes(id),
    ).length * CAURIS_PER_CORRECT_ANSWER;

  const goHome = () => router.replace(testMode ? "/?test=1" : "/");

  const shareQuestionReport = (category: string) => {
    if (!question) return;
    const message = [
      `${text.reportCategory}: ${category}`,
      `${text.reportId} : ${question.id}`,
      `${text.reportRegion} : ${question.region}`,
      `${text.reportQuestionLabel} : ${question.question}`,
      `${text.reportChoices} : ${question.choix.join(" | ")}`,
      `${text.reportExpectedAnswer} : ${question.reponse}`,
      `${text.reportExplanation} : ${question.explication}`,
    ].join("\\n");
    void Share.share({ title: text.reportTitle, message }, { dialogTitle: text.reportTitle });
  };

