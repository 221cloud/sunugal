import { useCallback, useState } from "react";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { regions } from "../data/regions";
import { getCaurisToNextRegion, getUnlockedRegionCount, isRegionUnlocked } from "../src/game";
import { labels } from "../src/i18n";
import { loadProgress } from "../src/storage";
import type { Progress } from "../src/types";
import { isTestMode } from "../src/testMode";

const colors = {
  green: "#087B5D",
  cream: "#F7F3E9",
  ink: "#183A31",
  muted: "#77877F",
  lime: "#E6EF77",
  white: "#FFFFFF",
  locked: "#E9EBE4",
};

export default function CarteScreen() {
  const router = useRouter();
  const { test } = useLocalSearchParams<{ test?: string | string[] }>();
  const testMode = isTestMode(test);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [loadError, setLoadError] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      loadProgress()
        .then((value) => {
          if (active) {
            setProgress(value);
            setLoadError(false);
          }
        })
        .catch(() => {
          if (active) setLoadError(true);
        });
      return () => {
        active = false;
      };
    }, []),
  );

  const goHome = () => router.replace("/");

  if (loadError) {
    return (
      <SafeAreaView style={styles.centered}>
        <Text style={styles.errorTitle}>Impossible de charger la progression</Text>
        <Text style={styles.errorText}>Vérifie le stockage local puis réessaie.</Text>
        <Pressable onPress={goHome} style={styles.backButton}>
          <Text style={styles.backButtonText}>‹  Retour à l’accueil</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  if (!progress) {
    return (
      <SafeAreaView style={styles.centered}>
        <ActivityIndicator color={colors.green} />
      </SafeAreaView>
    );
  }

  const text = labels[progress.language];
  const unlockedCount = getUnlockedRegionCount(progress.cauris);
  const caurisToNextRegion = getCaurisToNextRegion(progress.cauris);
  const nextRegion = regions[unlockedCount];
  const progressWidth = `${(unlockedCount / regions.length) * 100}%` as `${number}%`;

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
        {testMode && <View style={styles.testBanner}><Text style={styles.testBannerText}>Mode test</Text></View>}
        <Pressable
          accessibilityRole="button"
          onPress={goHome}
          style={styles.backButton}
        >
          <Text style={styles.backArrow}>‹</Text>
          <Text style={styles.backButtonText}>{text.quizBack}</Text>
        </Pressable>

        <View style={styles.summaryCard}>
          <Text style={styles.eyebrow}>{text.explore}</Text>
          <Text style={styles.title}>{text.mapTitle}</Text>
          <Text style={styles.subtitle}>{text.mapSubtitle}</Text>
          <View style={styles.summaryRow}>
            <View>
              <Text style={styles.balanceLabel}>{text.cauris}</Text>
              <Text style={styles.balanceValue}>{progress.cauris}</Text>
            </View>
            <Text style={styles.unlockedCount}>
              {unlockedCount} / {regions.length}
            </Text>
          </View>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: progressWidth }]} />
          </View>
          <Text style={styles.progressCaption}>{text.regionsProgress}</Text>
          <View style={styles.nextUnlock}>
            {caurisToNextRegion === null ? (
              <Text style={styles.nextUnlockText}>{text.regionsAllUnlocked}</Text>
            ) : (
              <Text style={styles.nextUnlockText}>
                {text.nextRegionPrefix}{caurisToNextRegion}{text.nextRegionSuffix}{nextRegion?.name}.
              </Text>
            )}
          </View>
        </View>

        <View style={styles.regionList}>
          {regions.map((region, index) => {
            const unlocked = isRegionUnlocked(index, progress.cauris);
            return (
              <View
                key={region.id}
                style={[styles.regionRow, unlocked ? styles.regionUnlocked : styles.regionLocked]}
              >
                <View style={[styles.regionBadge, unlocked ? styles.badgeUnlocked : styles.badgeLocked]}>
                  <Text style={[styles.regionNumber, unlocked && styles.regionNumberUnlocked]}>
                    {String(index + 1).padStart(2, "0")}
                  </Text>
                </View>
                <View style={styles.regionCopy}>
                  <Text style={styles.regionName}>{region.name}</Text>
                  <Text style={styles.regionDescription}>{region.description}</Text>
                </View>
                <Text style={[styles.regionStatus, unlocked ? styles.statusUnlocked : styles.statusLocked]}>
                  {unlocked ? text.regionUnlocked : text.regionLocked}
                </Text>
              </View>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.cream },
  testBanner: { alignSelf: "flex-start", backgroundColor: "#E27F67", borderRadius: 10, paddingVertical: 8, paddingHorizontal: 12, marginBottom: 10 },
  testBannerText: { color: "#FFFFFF", fontSize: 11, fontWeight: "900", letterSpacing: 1 },
  page: { width: "100%", maxWidth: 680, alignSelf: "center", paddingHorizontal: 22, paddingTop: 8, paddingBottom: 34 },
  centered: { flex: 1, backgroundColor: colors.cream, alignItems: "center", justifyContent: "center", padding: 28 },
  backButton: { minHeight: 40, flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: 5, marginBottom: 12 },
  backArrow: { color: colors.green, fontSize: 30, lineHeight: 32, marginTop: -3 },
  backButtonText: { color: colors.ink, fontSize: 12, fontWeight: "800" },
  summaryCard: { padding: 20, borderRadius: 23, backgroundColor: colors.green },
  eyebrow: { color: colors.lime, fontSize: 9, fontWeight: "900", letterSpacing: 1.4 },
  title: { color: colors.white, fontSize: 27, lineHeight: 33, fontWeight: "900", marginTop: 9 },
  subtitle: { color: "rgba(255,255,255,0.78)", fontSize: 12, lineHeight: 18, marginTop: 5 },
  summaryRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", marginTop: 20 },
  balanceLabel: { color: "rgba(255,255,255,0.76)", fontSize: 10, fontWeight: "700" },
  balanceValue: { color: colors.white, fontSize: 25, fontWeight: "900", marginTop: 2 },
  unlockedCount: { color: colors.lime, fontSize: 15, fontWeight: "900", marginBottom: 3 },
  progressTrack: { height: 7, borderRadius: 4, backgroundColor: "rgba(255,255,255,0.2)", marginTop: 12, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 4, backgroundColor: colors.lime },
  progressCaption: { color: "rgba(255,255,255,0.76)", fontSize: 10, marginTop: 7 },
  nextUnlock: { padding: 12, borderRadius: 13, backgroundColor: "rgba(255,255,255,0.12)", marginTop: 16 },
  nextUnlockText: { color: colors.white, fontSize: 11, lineHeight: 17, fontWeight: "700" },
  regionList: { gap: 9, marginTop: 18 },
  regionRow: { minHeight: 70, flexDirection: "row", alignItems: "center", gap: 11, padding: 11, borderRadius: 16 },
  regionUnlocked: { backgroundColor: colors.white },
  regionLocked: { backgroundColor: colors.locked },
  regionBadge: { width: 40, height: 40, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  badgeUnlocked: { backgroundColor: colors.green },
  badgeLocked: { backgroundColor: "#D8DCD2" },
  regionNumber: { color: colors.muted, fontSize: 10, fontWeight: "900" },
  regionNumberUnlocked: { color: colors.white },
  regionCopy: { flex: 1 },
  regionName: { color: colors.ink, fontSize: 13, fontWeight: "900" },
  regionDescription: { color: colors.muted, fontSize: 10, lineHeight: 15, marginTop: 3 },
  regionStatus: { maxWidth: 76, textAlign: "right", fontSize: 9, lineHeight: 13, fontWeight: "900" },
  statusUnlocked: { color: colors.green },
  statusLocked: { color: colors.muted },
  errorTitle: { color: colors.ink, fontSize: 20, lineHeight: 27, fontWeight: "900", textAlign: "center" },
  errorText: { color: colors.muted, textAlign: "center", marginTop: 10, lineHeight: 22 },
});
