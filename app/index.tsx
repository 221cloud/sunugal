"use client";

import { useCallback, useState } from "react";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import {
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import type { StyleProp, ViewStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import appConfig from "../app.json";
import { regions } from "../data/regions";
import { getLocalDateKey, getUnlockedRegionCount, questions } from "../src/game";
import { labels } from "../src/i18n";
import { loadProgress, saveProgress } from "../src/storage";
import { isTestMode, resetProgressForTest, unlockNextRegionForTest } from "../src/testMode";
import type { Language, Progress } from "../src/types";

const colors = {
  green: "#087B5D",
  darkGreen: "#064F40",
  cream: "#F7F3E9",
  ink: "#183A31",
  muted: "#77877F",
  lime: "#E6EF77",
  coral: "#E27F67",
  white: "#FFFFFF",
};

function CauriIcon({ style }: { style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.cauriShape, style]}>
      <View style={styles.cauriOpening} />
      <View style={[styles.cauriTooth, styles.cauriToothLeftTop]} />
      <View style={[styles.cauriTooth, styles.cauriToothRightUpper]} />
      <View style={[styles.cauriTooth, styles.cauriToothLeftLower]} />
      <View style={[styles.cauriTooth, styles.cauriToothRightBottom]} />
    </View>
  );
}

export default function HomeScreen() {
  const router = useRouter();
  const { test } = useLocalSearchParams<{ test?: string | string[] }>();
  const testMode = isTestMode(test);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [showInstallGuide, setShowInstallGuide] = useState(false);
  const [showApkGuide, setShowApkGuide] = useState(false);
  const [selectedTestRegion, setSelectedTestRegion] = useState<string | null>(null);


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

  const updateLanguage = async (language: Language) => {
    if (!progress || progress.language === language) return;
    const updated = { ...progress, language };
    try {
      await saveProgress(updated);
      setProgress(updated);
    } catch {
      Alert.alert("Erreur", "La préférence de langue n’a pas pu être sauvegardée.");
    }
  };

  const onPlay = () => {
    if (!progress) return;
    const text = labels[progress.language];
    if (!testMode && progress.lastPlayedDate === getLocalDateKey()) {
      Alert.alert(text.doneTitle, text.doneMessage);
    } else {
      router.push({ pathname: "/quiz", params: testMode ? { test: "1", ...(selectedTestRegion ? { region: selectedTestRegion } : {}) } : {} });
    }
  };

  if (loadError) {
    return (
      <SafeAreaView style={styles.centered}>
        <Text style={styles.errorTitle}>Impossible de charger la partie</Text>
        <Text style={styles.errorText}>Vérifie le stockage local puis relance l’application.</Text>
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
  const doneToday = progress.lastPlayedDate === getLocalDateKey();
  const masteredCount = Math.min(progress.successfulQuestionIds.length, questions.length);
  const masteredPercent = questions.length === 0 ? 0 : Math.round((masteredCount / questions.length) * 100);

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View style={styles.brand}>
            <View style={styles.brandMark}><Text style={styles.brandMarkText}>S</Text></View>
            <View>
              <Text style={styles.brandName}>Sunugal</Text>
              <Text style={styles.brandSlogan}>{text.brandSlogan}</Text>
            </View>
          </View>
          <View style={styles.languageToggle}>
            {(["fr", "wo"] as const).map((language) => (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: progress.language === language }}
                key={language}
                onPress={() => updateLanguage(language)}
                style={[styles.languageOption, progress.language === language && styles.languageSelected]}
              >
                <Text style={[styles.languageText, progress.language === language && styles.languageTextSelected]}>
                  {language.toUpperCase()}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        {testMode && (
          <View style={styles.testBanner}><Text style={styles.testBannerText}>Mode test</Text></View>
        )}

        <View style={styles.hero}>
          <View style={styles.dailyTag}>
            <View style={styles.tagDot} />
            <Text style={styles.dailyTagText}>{text.daily}</Text>
          </View>
          <Text style={styles.heroTitle}>{text.heroTitle}</Text>
          <Text style={styles.heroSubtitle}>{text.heroSubtitle}</Text>
          <View style={styles.heroArt} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <View style={styles.sun} />
            <View style={styles.horizon} />
            <View style={styles.paddle} />
            <View style={styles.pirogueHull}>
              <View style={styles.pirogueRim} />
              <View style={styles.pirogueStripeOne} />
              <View style={styles.pirogueStripeTwo} />
              <View style={styles.pirogueStripeThree} />
            </View>
          </View>
          <Text style={styles.heroFootnote}>{text.heroFootnote}</Text>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <View style={[styles.statIcon, styles.cauriIcon]}><CauriIcon /></View>
            <View>
              <Text style={styles.statLabel}>{text.cauris}</Text>
              <Text style={styles.statValue}>{progress.cauris}</Text>
            </View>
          </View>
          <View style={styles.statCard}>
            <View style={[styles.statIcon, styles.streakIcon]}><CauriIcon /></View>
            <View>
              <Text style={styles.statLabel}>{text.streak}</Text>
              <Text style={styles.statValue}>{progress.streak}</Text>
              {progress.streak >= 7 && (
                <Text style={styles.streakBadge}>
                  {progress.streak >= 100 ? text.badge100 : progress.streak >= 30 ? text.badge30 : text.badge7}
                </Text>
              )}
            </View>
            <Text style={styles.statUnit}>{progress.streak === 1 ? text.day : text.days}</Text>
          </View>
        </View>

        <View style={styles.masteryCard}>
          <View style={styles.masteryHeading}>
            <Text style={styles.masteryTitle}>{text.masteryTitle}</Text>
            <Text style={styles.masteryCount}>{masteredCount} / {questions.length}</Text>
          </View>
          <View style={styles.masteryTrack} accessibilityRole="progressbar" accessibilityLabel={text.masteryTitle} accessibilityValue={{ min: 0, max: questions.length, now: masteredCount }}>
            <View style={[styles.masteryFill, { width: `${masteredPercent}%` }]} />
          </View>
          <Text style={styles.masteryCaption}>{text.masteryCaption}</Text>
        </View>

        <View style={styles.sectionHeading}>
          <View>
            <Text style={styles.sectionEyebrow}>{text.yourJourney}</Text>
            <Text style={styles.sectionTitle}>{text.dailyChallenge}</Text>
          </View>
          <View style={styles.questionCount}>
            <Text style={styles.questionCountNumber}>05</Text>
            <Text style={styles.questionCountLabel}>{text.questions}</Text>
          </View>
        </View>

        <Pressable
          accessibilityRole="button"
          onPress={onPlay}
          style={({ pressed }) => [styles.playButton, pressed && styles.buttonPressed]}
        >
          <View style={styles.playIcon}><Text style={styles.playTriangle}>▶</Text></View>
          <Text style={styles.playButtonText}>{doneToday && !testMode ? text.done : text.play}</Text>
          <Text style={styles.buttonArrow}>→</Text>
        </Pressable>
        <Text style={styles.rewardHint}>{doneToday && !testMode ? text.tomorrow : text.rewardHint}</Text>
        {testMode && (
          <View style={styles.testTools}>
            <Text style={styles.testRegionLabel}>Région à tester</Text>
            <View style={styles.testRegionOptions}>
              <Pressable accessibilityRole="button" accessibilityState={{ selected: selectedTestRegion === null }} onPress={() => setSelectedTestRegion(null)} style={[styles.testRegionOption, selectedTestRegion === null && styles.testRegionOptionSelected]}>
                <Text style={[styles.testRegionOptionText, selectedTestRegion === null && styles.testRegionOptionTextSelected]}>Toutes</Text>
              </Pressable>
              {regions.map((region) => {
                const count = questions.filter((question) => question.region === region.name).length;
                return (
                  <Pressable key={region.id} accessibilityRole="button" accessibilityState={{ selected: selectedTestRegion === region.name }} onPress={() => setSelectedTestRegion(region.name)} style={[styles.testRegionOption, selectedTestRegion === region.name && styles.testRegionOptionSelected]}>
                    <Text style={[styles.testRegionOptionText, selectedTestRegion === region.name && styles.testRegionOptionTextSelected]}>{region.name} ({count})</Text>
                  </Pressable>
                );
              })}
            </View>
            <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: "/quiz", params: { test: "1", ...(selectedTestRegion ? { region: selectedTestRegion } : {}) } })} style={styles.testButton}>
              <Text style={styles.testButtonText}>Rejouer le défi du jour</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => Alert.alert("Réinitialiser ma progression", "Toute ta progression locale sera effacée.", [{ text: "Annuler", style: "cancel" }, { text: "Réinitialiser", style: "destructive", onPress: () => { const reset = resetProgressForTest(progress); void saveProgress(reset).then(() => setProgress(reset)).catch(() => Alert.alert("Erreur", "La progression n’a pas pu être réinitialisée.")); } }])} style={styles.testButton}>
              <Text style={styles.testButtonText}>Réinitialiser ma progression</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => { const updated = unlockNextRegionForTest(progress, regions.length); void saveProgress(updated).then(() => setProgress(updated)).catch(() => Alert.alert("Erreur", "La région n’a pas pu être débloquée.")); }} style={styles.testButton}>
              <Text style={styles.testButtonText}>Débloquer la région suivante</Text>
            </Pressable>
          </View>
        )}
        {Platform.OS === "android" && (
          <View style={styles.installCard}>
            <Pressable
              accessibilityRole="link"
              onPress={() => void Linking.openURL("https://github.com/221cloud/sunugal/releases/latest/download/Sunugal.apk")}
              style={({ pressed }) => [styles.installToggle, pressed && styles.buttonPressed]}
            >
              <Text style={styles.installLink}>↓ Télécharger l'APK</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: showApkGuide }}
              onPress={() => setShowApkGuide((visible) => !visible)}
              style={styles.installToggle}
            >
              <Text style={styles.installText}>Étapes d'installation</Text>
              <Text style={styles.installToggleIcon}>{showApkGuide ? "−" : "+"}</Text>
            </Pressable>
            {showApkGuide && (
              <View style={styles.installInstructions}>
                <Text style={styles.installHeading}>Français</Text>
                <Text style={styles.installText}>1. Télécharge l'APK sur ton téléphone Android.</Text>
                <Text style={styles.installText}>2. Ouvre le fichier téléchargé et autorise l'installation depuis cette source si Android le demande.</Text>
                <Text style={styles.installText}>3. Appuie sur « Installer », puis ouvre Sunugal.</Text>
                <Text style={styles.installHeading}>Wolof (à vérifier)</Text>
                <Text style={styles.installText}>1. Yebbi APK bi ci sa telefon Android.</Text>
                <Text style={styles.installText}>2. Ubbil fichier bi; su Android laajee, may ko ndigal ngir samp ci fii.</Text>
                <Text style={styles.installText}>3. Cuqal « Installer », nga ubbi Sunugal.</Text>
              </View>
            )}
          </View>
        )}
        {Platform.OS === "web" && (
          <View style={styles.installCard}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: showInstallGuide }}
              onPress={() => setShowInstallGuide((visible) => !visible)}
              style={({ pressed }) => [styles.installToggle, pressed && styles.buttonPressed]}
            >
              <Text style={styles.installLink}>↓ Installer l'application</Text>
              <Text style={styles.installToggleIcon}>{showInstallGuide ? "−" : "+"}</Text>
            </Pressable>
            {showInstallGuide && (
              <View style={styles.installInstructions}>
                <Text style={styles.installHeading}>iPhone</Text>
                <Text style={styles.installText}>Safari : Partager → « Sur l’écran d’accueil » → Ajouter.</Text>
                <Text style={styles.installHeading}>Android</Text>
                <Text style={styles.installText}>Chrome : menu ⋮ → « Installer l’application » ou « Ajouter à l’écran d’accueil ».</Text>
                <Text style={styles.installHeading}>Wolof (à vérifier)</Text>
                <Text style={styles.installText}>iPhone : Ubbil Sunugal ci Safari, cuqal « Partager », tànnal « Sur l’écran d’accueil », topp ci « Ajouter ».</Text>
                <Text style={styles.installText}>Android : Ubbil Sunugal ci Chrome, cuqal menu ⋮, tànnal « Installer l’application » walla « Ajouter à l’écran d’accueil ».</Text>
              </View>
            )}
          </View>
        )}
        {getUnlockedRegionCount(progress.cauris) === regions.length && !doneToday && (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push({ pathname: "/quiz", params: { mode: "infinite" } })}
            style={({ pressed }) => [styles.replayButton, pressed && styles.buttonPressed]}
          >
            <Text style={styles.replayIcon}>∞</Text>
            <View style={styles.replayCopy}>
              <Text style={styles.replayButtonText}>{text.infinite}</Text>
              <Text style={styles.replaySubtitle}>{text.rewardHint}</Text>
            </View>
            <Text style={styles.mapButtonArrow}>→</Text>
          </Pressable>
        )}
        {doneToday && progress.missedQuestionIds.length > 0 && (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push({ pathname: "/quiz", params: { mode: "replay" } })}
            style={({ pressed }) => [styles.replayButton, pressed && styles.buttonPressed]}
          >
            <Text style={styles.replayIcon}>↻</Text>
            <View style={styles.replayCopy}>
              <Text style={styles.replayButtonText}>{text.replay}</Text>
              <Text style={styles.replaySubtitle}>{text.replaySubtitle}</Text>
            </View>
            <Text style={styles.mapButtonArrow}>→</Text>
          </Pressable>
        )}

        <View style={styles.regionsCard}>
          <View style={styles.regionsHeading}>
            <View>
              <Text style={styles.sectionEyebrow}>{text.explore}</Text>
              <Text style={styles.regionsTitle}>{text.regionsTitle}</Text>
            </View>
            <View style={styles.regionCount}>
              <Text style={styles.regionCountText}>
                {String(getUnlockedRegionCount(progress.cauris)).padStart(2, "0")} / {regions.length}
              </Text>
            </View>
          </View>
          <View style={styles.regionRow}>
            <View style={styles.regionBadge}><Text style={styles.regionNumber}>01</Text></View>
            <View style={styles.regionCopy}>
              <Text style={styles.regionName}>Dakar</Text>
              <Text style={styles.regionCaption}>{text.firstRegion}</Text>
            </View>
            <Text style={styles.regionCheck}>✓</Text>
          </View>
          <Text style={styles.unlockHint}>{text.unlockHint}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push({ pathname: "/carte", params: testMode ? { test: "1" } : {} })}
            style={({ pressed }) => [styles.mapButton, pressed && styles.buttonPressed]}
          >
            <Text style={styles.mapButtonText}>{text.viewMap}</Text>
            <Text style={styles.mapButtonArrow}>→</Text>
          </Pressable>
        </View>
        <Text style={styles.versionLabel}>Sunugal · v{appConfig.expo.version}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.cream },
  testBanner: { backgroundColor: colors.coral, borderRadius: 10, paddingVertical: 8, paddingHorizontal: 12, marginBottom: 12, alignSelf: "flex-start" },
  testBannerText: { color: colors.white, fontSize: 11, fontWeight: "900", letterSpacing: 1 },
  testTools: { gap: 8, marginTop: 12, marginBottom: 8 },
  testRegionLabel: { color: colors.ink, fontSize: 12, fontWeight: "900", marginTop: 4 },
  testRegionOptions: { flexDirection: "row", flexWrap: "wrap", gap: 7, marginBottom: 4 },
  testRegionOption: { borderRadius: 10, borderWidth: 1, borderColor: "#D7DCCF", backgroundColor: colors.white, paddingHorizontal: 10, paddingVertical: 8 },
  testRegionOptionSelected: { backgroundColor: colors.green, borderColor: colors.green },
  testRegionOptionText: { color: colors.ink, fontSize: 10, fontWeight: "800" },
  testRegionOptionTextSelected: { color: colors.white },

  testButton: { backgroundColor: "#FBE8E2", borderWidth: 1, borderColor: colors.coral, borderRadius: 12, padding: 12 },
  testButtonText: { color: colors.ink, fontSize: 12, fontWeight: "800", textAlign: "center" },
  page: { width: "100%", maxWidth: 680, alignSelf: "center", paddingHorizontal: 22, paddingTop: 8, paddingBottom: 34 },
  centered: { flex: 1, backgroundColor: colors.cream, alignItems: "center", justifyContent: "center", padding: 28 },
  errorTitle: { color: colors.ink, fontSize: 20, fontWeight: "800", textAlign: "center" },
  errorText: { color: colors.muted, textAlign: "center", marginTop: 10, lineHeight: 22 },
  header: { height: 62, flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 15 },
  brand: { flexDirection: "row", alignItems: "center", gap: 10 },
  brandMark: { width: 42, height: 42, borderRadius: 15, backgroundColor: colors.lime, alignItems: "center", justifyContent: "center", transform: [{ rotate: "-5deg" }] },
  brandMarkText: { color: colors.green, fontWeight: "900", fontSize: 24 },
  brandName: { color: colors.ink, fontWeight: "900", fontSize: 17 },
  brandSlogan: { color: colors.muted, fontSize: 9, marginTop: 3, fontWeight: "700" },
  languageToggle: { flexDirection: "row", gap: 3, padding: 3, borderRadius: 12, backgroundColor: "#EAEDE3" },
  languageOption: { minWidth: 36, alignItems: "center", paddingVertical: 7, borderRadius: 9 },
  languageSelected: { backgroundColor: colors.white },
  languageText: { color: colors.muted, fontWeight: "800", fontSize: 10 },
  languageTextSelected: { color: colors.green },
  hero: { minHeight: 273, borderRadius: 26, padding: 23, backgroundColor: colors.green, overflow: "hidden" },
  dailyTag: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 7, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 6, backgroundColor: "rgba(255,255,255,0.14)" },
  tagDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.lime },
  dailyTagText: { color: colors.lime, fontWeight: "800", letterSpacing: 1.1, fontSize: 9, textTransform: "uppercase" },
  heroTitle: { color: colors.white, fontWeight: "900", fontSize: 32, lineHeight: 37, letterSpacing: -1, marginTop: 16, maxWidth: 280 },
  heroSubtitle: { color: "rgba(255,255,255,0.78)", fontSize: 12, lineHeight: 19, marginTop: 8, maxWidth: 250 },
  heroArt: { position: "absolute", right: -4, bottom: 0, width: 185, height: 152 },
  sun: { position: "absolute", right: 23, top: 6, width: 53, height: 53, borderRadius: 27, backgroundColor: colors.lime },
  horizon: { position: "absolute", width: 220, height: 75, right: -20, bottom: -34, borderRadius: 110, backgroundColor: colors.darkGreen, transform: [{ rotate: "-9deg" }] },
  pirogueHull: { position: "absolute", right: 22, top: 98, width: 138, height: 25, borderTopLeftRadius: 12, borderTopRightRadius: 12, borderBottomLeftRadius: 70, borderBottomRightRadius: 70, backgroundColor: colors.coral, overflow: "hidden" },
  pirogueRim: { position: "absolute", top: 0, left: 5, right: 5, height: 4, borderRadius: 3, backgroundColor: colors.lime },
  pirogueStripeOne: { position: "absolute", top: 8, left: 20, width: 38, height: 4, borderRadius: 2, backgroundColor: "#F5C45A" },
  pirogueStripeTwo: { position: "absolute", top: 15, left: 48, width: 34, height: 4, borderRadius: 2, backgroundColor: "#35B49A" },
  pirogueStripeThree: { position: "absolute", top: 8, right: 17, width: 26, height: 4, borderRadius: 2, backgroundColor: "#F5C45A" },
  paddle: { position: "absolute", top: 73, right: 32, width: 3, height: 42, borderRadius: 2, backgroundColor: "#F5C45A", transform: [{ rotate: "28deg" }] },
  cauriShape: { width: 24, height: 14, borderRadius: 9, borderWidth: 1, borderColor: "#D6BF8E", backgroundColor: "#F8EBCF", alignItems: "center", justifyContent: "center", transform: [{ rotate: "-18deg" }] },
  cauriOpening: { position: "absolute", width: 3, height: 8, borderRadius: 2, backgroundColor: "#8B6032" },
  cauriTooth: { position: "absolute", width: 3, height: 1.5, borderRadius: 1, backgroundColor: "#FFF9EC" },
  cauriToothLeftTop: { left: 8, top: 3 },
  cauriToothRightUpper: { left: 13, top: 4.5 },
  cauriToothLeftLower: { left: 8, top: 7 },
  cauriToothRightBottom: { left: 13, top: 8.5 },
  heroFootnote: { position: "absolute", left: 23, right: 155, bottom: 15, color: "#FFFFFF", fontSize: 9, lineHeight: 12, letterSpacing: 0.5, fontWeight: "900" },
  statsRow: { flexDirection: "row", gap: 11, marginTop: 15 },
  statCard: { flex: 1, minHeight: 82, borderRadius: 18, backgroundColor: colors.white, padding: 12, flexDirection: "row", alignItems: "center", gap: 9, shadowColor: "#24483B", shadowOpacity: 0.05, shadowRadius: 12, elevation: 2 },
  statIcon: { width: 37, height: 37, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  cauriIcon: { backgroundColor: "#F7EBD3" },
  streakIcon: { backgroundColor: "#FBE8E2" },
  statLabel: { color: colors.muted, fontSize: 9, fontWeight: "700" },
  statValue: { color: colors.ink, fontSize: 21, fontWeight: "900", marginTop: 1 },
  streakBadge: { color: colors.green, fontSize: 8, fontWeight: "900", marginTop: 2 },
  statUnit: { marginLeft: "auto", color: "#C5A361", fontSize: 10, fontWeight: "800" },
  masteryCard: { marginTop: 12, padding: 15, borderRadius: 16, backgroundColor: colors.white },
  masteryHeading: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  masteryTitle: { color: colors.ink, fontSize: 12, fontWeight: "900" },
  masteryCount: { color: colors.green, fontSize: 13, fontWeight: "900" },
  masteryTrack: { height: 8, borderRadius: 5, backgroundColor: "#E6E8DC", overflow: "hidden", marginTop: 10 },
  masteryFill: { height: "100%", borderRadius: 5, backgroundColor: colors.green },
  masteryCaption: { color: colors.muted, fontSize: 10, marginTop: 7 },
  versionLabel: { color: colors.muted, fontSize: 9, textAlign: "center", marginTop: 18 },
  sectionHeading: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", marginTop: 25, marginBottom: 13 },
  sectionEyebrow: { color: colors.green, fontSize: 9, fontWeight: "900", letterSpacing: 1.3 },
  sectionTitle: { color: colors.ink, fontSize: 20, fontWeight: "900", marginTop: 4, letterSpacing: -0.4 },
  questionCount: { flexDirection: "row", alignItems: "baseline", gap: 4 },
  questionCountNumber: { color: colors.ink, fontSize: 16, fontWeight: "900" },
  questionCountLabel: { color: colors.muted, fontSize: 10, fontWeight: "700" },
  playButton: { height: 60, borderRadius: 17, backgroundColor: colors.ink, flexDirection: "row", alignItems: "center", paddingHorizontal: 14, gap: 12 },
  buttonPressed: { opacity: 0.86, transform: [{ scale: 0.99 }] },
  playIcon: { width: 34, height: 34, borderRadius: 12, backgroundColor: colors.lime, alignItems: "center", justifyContent: "center" },
  playTriangle: { color: colors.darkGreen, fontSize: 12, marginLeft: 2 },
  playButtonText: { color: colors.white, fontSize: 15, fontWeight: "900", flex: 1 },
  buttonArrow: { color: colors.lime, fontSize: 22, fontWeight: "700" },
  rewardHint: { color: colors.muted, fontSize: 10, textAlign: "center", marginTop: 9 },
  installCard: { marginTop: 12, paddingHorizontal: 13, paddingVertical: 10, borderRadius: 14, backgroundColor: "#ECEFE4" },
  installToggle: { minHeight: 28, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  installLink: { color: colors.green, fontSize: 11, fontWeight: "900" },
  installToggleIcon: { color: colors.green, fontSize: 18, fontWeight: "900" },
  installInstructions: { borderTopWidth: 1, borderTopColor: "#DDE3D7", marginTop: 8, paddingTop: 9, gap: 4 },
  installHeading: { color: colors.ink, fontSize: 10, fontWeight: "900", marginTop: 5 },
  installText: { color: colors.muted, fontSize: 10, lineHeight: 15 },
  replayButton: { minHeight: 62, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, marginTop: 12, borderRadius: 16, backgroundColor: colors.white },
  replayIcon: { color: colors.green, fontSize: 25, fontWeight: "800" },
  replayCopy: { flex: 1 },
  replayButtonText: { color: colors.ink, fontSize: 13, fontWeight: "900" },
  replaySubtitle: { color: colors.muted, fontSize: 10, marginTop: 3 },
  regionsCard: { marginTop: 24, padding: 16, borderRadius: 20, backgroundColor: "#ECEFE4" },
  regionsHeading: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  regionsTitle: { color: colors.ink, fontWeight: "900", fontSize: 17, marginTop: 4 },
  regionCount: { backgroundColor: colors.white, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 10 },
  regionCountText: { color: colors.green, fontSize: 9, fontWeight: "900", letterSpacing: 0.5 },
  regionRow: { marginTop: 14, padding: 11, borderRadius: 15, backgroundColor: colors.white, flexDirection: "row", alignItems: "center", gap: 11 },
  regionBadge: { width: 38, height: 38, borderRadius: 13, backgroundColor: colors.green, alignItems: "center", justifyContent: "center" },
  regionNumber: { color: colors.white, fontSize: 10, fontWeight: "900" },
  regionCopy: { flex: 1 },
  regionName: { color: colors.ink, fontWeight: "900", fontSize: 13 },
  regionCaption: { color: colors.muted, fontSize: 10, marginTop: 3 },
  regionCheck: { color: colors.green, fontWeight: "900", fontSize: 18 },
  unlockHint: { color: colors.muted, fontSize: 10, lineHeight: 15, marginTop: 10 },
  mapButton: { minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 13, marginTop: 12, borderRadius: 13, backgroundColor: colors.white },
  mapButtonText: { color: colors.green, fontSize: 12, fontWeight: "900" },
  mapButtonArrow: { color: colors.green, fontSize: 19, fontWeight: "800" },
});
