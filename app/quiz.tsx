import { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  ActivityIndicator,
  Alert,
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

  const reportQuestion = () => {
    Alert.alert(text.reportTitle, text.reportPrompt, [
      { text: text.reportCancel, style: "cancel" },
      { text: text.reportAnswer, onPress: () => shareQuestionReport(text.reportAnswer) },
      { text: text.reportExplanationOption, onPress: () => shareQuestionReport(text.reportExplanationOption) },
      { text: text.reportWording, onPress: () => shareQuestionReport(text.reportWording) },
      { text: text.reportOther, onPress: () => shareQuestionReport(text.reportOther) },
    ]);
  };

  const chooseAnswer = (answer: string) => {
    if (phase !== "question" || selectedAnswer !== null || !question) return;
    setSelectedAnswer(answer);
    if (answer === question.reponse) {
      setCorrectCount((count) => count + 1);
      setCorrectQuestionIds((ids) => [...ids, question.id]);
    }
    setPhase("review");
  };

  const persistResult = async (result: Progress) => {
    setPhase("saving");
    try {
      await saveProgress(result);
      setPhase("complete");
      if (getUnlockedRegionCount(result.cauris) === regions.length && !result.congratulationsSeen) {
        router.replace("/felicitations");
      }
    } catch {
      setPhase("save-error");
    }
  };

  const finishQuiz = () => {
    if (!session || phase !== "review") return;
    if (testMode) {
      setPhase("complete");
      return;
    }
    const result = isReplay
      ? completeReplayQuiz(session.progress, correctQuestionIds)
      : completeDailyQuiz(session.progress, session.questions, correctQuestionIds);
    setPendingProgress(result);
    void persistResult(result);
  };

  const continueQuiz = () => {
    if (!session || phase !== "review") return;
    if (isReplay && selectedAnswer !== question?.reponse) {
      setSelectedAnswer(null);
      setPhase("question");
      return;
    }
    if (isLastQuestion) {
      finishQuiz();
      return;
    }
    setCurrentIndex((index) => index + 1);
    setSelectedAnswer(null);
    setPhase("question");
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.centered}>
        <ActivityIndicator color={colors.green} />
      </SafeAreaView>
    );
  }

  if (loadError) {
    return (
      <SafeAreaView style={styles.centered}>
        <Text style={styles.emptyTitle}>Impossible de charger le quiz</Text>
        <Text style={styles.emptyText}>Vérifie le stockage local puis réessaie.</Text>
        <Pressable onPress={goHome} style={styles.secondaryButton}>
          <Text style={styles.secondaryButtonText}>{labels.fr.quizHome}</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  if (completedToday) {
    const completedText = text;
    return (
      <SafeAreaView style={styles.centered}>
        <Text style={styles.eyebrow}>SUNUGAL</Text>
        <Text style={styles.emptyTitle}>{completedText.quizDoneTitle}</Text>
        {session?.progress.lastScoreDate === getLocalDateKey() &&
          session.progress.lastScore !== null && (
            <Text style={styles.savedScore}>
              {completedText.quizSavedScore} : {session.progress.lastScore} / {DAILY_QUESTION_COUNT}
            </Text>
          )}
        <Text style={styles.emptyText}>{completedText.quizDoneMessage}</Text>
        <Pressable onPress={goHome} style={styles.primaryButton}>
          <Text style={styles.primaryButtonText}>{completedText.quizHome}</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  if (!session || !question) return null;

  if (phase === "complete" || phase === "save-error" || phase === "saving") {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.resultPage}>
          <View style={styles.resultMark}><Text style={styles.resultMarkText}>✓</Text></View>
          <Text style={styles.eyebrow}>SUNUGAL</Text>
          <Text style={styles.resultTitle}>{isReplay ? text.replayTitle : text.quizResult}</Text>
          <View style={styles.scoreCard}>
            <Text style={styles.scoreValue}>{correctCount} / {session.questions.length}</Text>
            <Text style={styles.scoreLabel}>{isReplay ? text.replayScore : text.quizScore}</Text>
            {isReplay && caurisEarned === 0 ? (
              <Text style={styles.noRewardText}>{text.replayNoCauris}</Text>
            ) : (
              <>
                <View style={styles.resultDivider} />
                <Text style={styles.cauriReward}>{caurisEarned}</Text>
                <Text style={styles.scoreLabel}>{isReplay ? text.replayCauris : text.quizCauris}</Text>
              </>
            )}
          </View>
          {phase === "saving" && (
            <View style={styles.saveStatus}>
              <ActivityIndicator color={colors.green} />
              <Text style={styles.saveStatusText}>{text.quizSaving}</Text>
            </View>
          )}
          {phase === "save-error" && (
            <View style={styles.saveErrorBox}>
              <Text style={styles.saveErrorText}>{text.quizSaveError}</Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => pendingProgress && void persistResult(pendingProgress)}
                style={styles.retryButton}
              >
                <Text style={styles.retryButtonText}>{text.quizRetry}</Text>
              </Pressable>
            </View>
          )}
          {phase === "complete" && (
            <Pressable
              accessibilityRole="button"
              onPress={goHome}
              style={styles.primaryButton}
            >
              <Text style={styles.primaryButtonText}>{text.quizHome}</Text>
            </Pressable>
          )}
        </View>
      </SafeAreaView>
    );
  }

  const progressPercent = `${((currentIndex + 1) / session.questions.length) * 100}%` as `${number}%`;

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
        {testMode && <View style={styles.testBanner}><Text style={styles.testBannerText}>Mode test</Text></View>}
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={text.quizBack}
            onPress={goHome}
            style={styles.backButton}
          >
            <Text style={styles.backArrow}>‹</Text>
            <Text style={styles.backText}>{text.quizBack}</Text>
          </Pressable>
          <Text style={styles.eyebrow}>{isReplay ? text.replay : isInfinite ? text.infinite : text.daily}</Text>
          <View style={styles.headerSpacer} />
        </View>

        <View style={styles.progressSection}>
          <View style={styles.progressLabels}>
            <Text style={styles.progressCaption}>{text.quizQuestion} {currentIndex + 1}</Text>
            <Text style={styles.progressCount}>{currentIndex + 1} / {session.questions.length}</Text>
          </View>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: progressPercent }]} />
          </View>
        </View>

        <View style={styles.questionCard}>
          <View style={styles.regionTag}>
            <Text style={styles.regionTagText}>{question.region.toUpperCase()}</Text>
          </View>
          <Text style={styles.questionText}>{question.question}</Text>
          <View style={styles.verifiedTag}>
            <Text style={styles.verifiedText}>À vérifier</Text>
          </View>
        </View>

        <Pressable
          accessibilityRole="button"
          onPress={reportQuestion}
          style={styles.reportButton}
        >
          <Text style={styles.reportButtonText}>⚑ {text.reportQuestion}</Text>
        </Pressable>

        <View style={styles.choices}>
          {question.choix.map((choice, index) => {
            const isSelected = selectedAnswer === choice;
            const isCorrect = choice === question.reponse;
            const showCorrect = phase === "review" && selectedAnswer === question.reponse && isCorrect;
            const showIncorrect = phase === "review" && isSelected && !isCorrect;
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: phase !== "question", selected: isSelected }}
                disabled={phase !== "question"}
                key={`${question.id}-${choice}`}
                onPress={() => chooseAnswer(choice)}
                style={[
                  styles.choice,
                  showCorrect && styles.choiceCorrect,
                  showIncorrect && styles.choiceIncorrect,
                ]}
              >
                <View style={[
                  styles.choiceLetter,
                  showCorrect && styles.choiceLetterCorrect,
                  showIncorrect && styles.choiceLetterIncorrect,
                ]}>
                  <Text style={[
                    styles.choiceLetterText,
                    (showCorrect || showIncorrect) && styles.choiceLetterTextSelected,
                  ]}>{String.fromCharCode(65 + index)}</Text>
                </View>
                <Text style={styles.choiceText}>{choice}</Text>
                {showCorrect && <Text style={styles.choiceCheck}>✓</Text>}
                {showIncorrect && <Text style={styles.choiceCross}>×</Text>}
              </Pressable>
            );
          })}
        </View>

        {phase === "review" && (
          <View style={[
            styles.explanationCard,
            selectedAnswer === question.reponse ? styles.explanationCorrect : styles.explanationIncorrect,
          ]}>
            <Text style={styles.answerFeedback}>
              {selectedAnswer === question.reponse ? text.quizCorrect : text.quizIncorrect}
            </Text>
            {selectedAnswer === question.reponse && (
              <Text style={styles.explanationText}>{question.explication}</Text>
            )}
          </View>
        )}

        {phase === "review" && (
          <Pressable
            accessibilityRole="button"
            onPress={continueQuiz}
            style={({ pressed }) => [styles.primaryButton, pressed && styles.buttonPressed]}
          >
            <Text style={styles.primaryButtonText}>
              {isLastQuestion ? text.quizFinish : text.quizNext}
            </Text>
            <Text style={styles.buttonArrow}>→</Text>
          </Pressable>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.cream },
  testBanner: { alignSelf: "flex-start", backgroundColor: colors.coral, borderRadius: 10, paddingVertical: 8, paddingHorizontal: 12, marginTop: 8 },
  testBannerText: { color: colors.white, fontSize: 11, fontWeight: "900", letterSpacing: 1 },
  page: { width: "100%", maxWidth: 680, alignSelf: "center", paddingHorizontal: 22, paddingTop: 8, paddingBottom: 34 },
  centered: { flex: 1, backgroundColor: colors.cream, alignItems: "center", justifyContent: "center", padding: 28 },
  header: { minHeight: 52, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  backButton: { flexDirection: "row", alignItems: "center", gap: 5, minWidth: 80 },
  backArrow: { color: colors.green, fontSize: 30, lineHeight: 32, marginTop: -3 },
  backText: { color: colors.ink, fontSize: 12, fontWeight: "800" },
  eyebrow: { color: colors.green, fontSize: 10, fontWeight: "900", letterSpacing: 1.5 },
  headerSpacer: { width: 80 },
  progressSection: { marginTop: 18 },
  progressLabels: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  progressCaption: { color: colors.ink, fontSize: 13, fontWeight: "800" },
  progressCount: { color: colors.muted, fontSize: 11, fontWeight: "800" },
  progressTrack: { height: 7, borderRadius: 4, backgroundColor: "#E6E8DC", marginTop: 9, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 4, backgroundColor: colors.green },
  questionCard: { marginTop: 22, padding: 20, borderRadius: 22, backgroundColor: colors.green, minHeight: 190, justifyContent: "center" },
  regionTag: { alignSelf: "flex-start", borderRadius: 10, backgroundColor: "rgba(255,255,255,0.16)", paddingHorizontal: 9, paddingVertical: 5 },
  regionTagText: { color: colors.lime, fontSize: 9, fontWeight: "900", letterSpacing: 1 },
  questionText: { color: colors.white, fontSize: 22, lineHeight: 29, fontWeight: "900", marginTop: 14 },
  verifiedTag: { alignSelf: "flex-start", marginTop: 12, borderRadius: 8, backgroundColor: "rgba(255,255,255,0.12)", paddingHorizontal: 7, paddingVertical: 4 },
  verifiedText: { color: "#F8EBCF", fontSize: 9, fontWeight: "800" },
  reportButton: { alignSelf: "flex-end", paddingVertical: 10, paddingHorizontal: 4, marginTop: 4 },
  reportButtonText: { color: colors.green, fontSize: 12, fontWeight: "800", textDecorationLine: "underline" },
  choices: { gap: 9, marginTop: 8 },
  choice: { minHeight: 56, flexDirection: "row", alignItems: "center", gap: 12, padding: 10, borderRadius: 15, backgroundColor: colors.white, borderWidth: 1.5, borderColor: "transparent" },
  choiceCorrect: { backgroundColor: colors.paleGreen, borderColor: colors.green },
  choiceIncorrect: { backgroundColor: colors.paleCoral, borderColor: colors.coral },
  choiceLetter: { width: 34, height: 34, alignItems: "center", justifyContent: "center", borderRadius: 11, backgroundColor: "#F0F1E9" },
  choiceLetterCorrect: { backgroundColor: colors.green },
  choiceLetterIncorrect: { backgroundColor: colors.coral },
  choiceLetterText: { color: colors.muted, fontSize: 12, fontWeight: "900" },
  choiceLetterTextSelected: { color: colors.white },
  choiceText: { color: colors.ink, fontSize: 14, fontWeight: "700", flex: 1 },
  choiceCheck: { color: colors.green, fontSize: 20, fontWeight: "900", marginRight: 4 },
  choiceCross: { color: colors.coral, fontSize: 22, fontWeight: "900", marginRight: 4 },
  explanationCard: { padding: 16, borderRadius: 16, marginTop: 16 },
  explanationCorrect: { backgroundColor: colors.paleGreen },
  explanationIncorrect: { backgroundColor: colors.paleCoral },
  answerFeedback: { color: colors.ink, fontSize: 14, fontWeight: "900" },
  correctAnswer: { color: colors.ink, fontSize: 12, lineHeight: 18, marginTop: 6 },
  correctAnswerValue: { fontWeight: "900" },
  explanationText: { color: colors.ink, fontSize: 12, lineHeight: 19, marginTop: 8 },
  primaryButton: { minHeight: 56, borderRadius: 17, backgroundColor: colors.ink, flexDirection: "row", alignItems: "center", justifyContent: "center", paddingHorizontal: 18, marginTop: 18, gap: 12 },
  primaryButtonText: { color: colors.white, fontSize: 14, fontWeight: "900", flex: 1, textAlign: "center" },
  buttonArrow: { color: colors.lime, fontSize: 22, fontWeight: "700" },
  buttonPressed: { opacity: 0.86, transform: [{ scale: 0.99 }] },
  resultPage: { width: "100%", maxWidth: 500, alignSelf: "center", alignItems: "center", padding: 24 },
  resultMark: { width: 64, height: 64, borderRadius: 23, backgroundColor: colors.lime, alignItems: "center", justifyContent: "center", marginBottom: 18 },
  resultMarkText: { color: colors.green, fontSize: 34, fontWeight: "900" },
  resultTitle: { color: colors.ink, fontSize: 30, lineHeight: 36, fontWeight: "900", marginTop: 7, textAlign: "center" },
  scoreCard: { width: "100%", alignItems: "center", padding: 22, borderRadius: 22, backgroundColor: colors.white, marginTop: 24 },
  scoreValue: { color: colors.green, fontSize: 38, fontWeight: "900" },
  scoreLabel: { color: colors.muted, fontSize: 12, fontWeight: "700", marginTop: 3 },
  resultDivider: { height: 1, alignSelf: "stretch", backgroundColor: "#ECEDE5", marginVertical: 17 },
  cauriReward: { color: colors.ink, fontSize: 27, fontWeight: "900" },
  noRewardText: { color: colors.green, fontSize: 14, lineHeight: 21, fontWeight: "900", textAlign: "center", marginTop: 20 },
  saveStatus: { alignItems: "center", gap: 9, marginTop: 22 },
  saveStatusText: { color: colors.muted, fontSize: 12, fontWeight: "700" },
  saveErrorBox: { alignSelf: "stretch", alignItems: "center", marginTop: 18, padding: 14, borderRadius: 15, backgroundColor: colors.paleCoral },
  saveErrorText: { color: colors.ink, textAlign: "center", fontSize: 12, lineHeight: 18 },
  retryButton: { paddingVertical: 9, paddingHorizontal: 14, marginTop: 7 },
  retryButtonText: { color: colors.darkGreen, fontSize: 13, fontWeight: "900" },
  emptyTitle: { color: colors.ink, fontSize: 22, lineHeight: 29, fontWeight: "900", textAlign: "center", marginTop: 8 },
  emptyText: { color: colors.muted, fontSize: 14, lineHeight: 21, textAlign: "center", marginTop: 10 },
  savedScore: { color: colors.green, fontSize: 16, fontWeight: "900", textAlign: "center", marginTop: 16 },
  secondaryButton: { paddingVertical: 14, paddingHorizontal: 20, marginTop: 18 },
  secondaryButtonText: { color: colors.green, fontSize: 14, fontWeight: "900" },
});
