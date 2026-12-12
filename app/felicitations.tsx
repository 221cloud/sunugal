import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { labels } from "../src/i18n";
import { loadProgress, saveProgress } from "../src/storage";
import type { Progress } from "../src/types";

const colors = { cream: "#F7F3E9", green: "#087B5D", ink: "#183A31", muted: "#77877F", lime: "#E6EF77", white: "#FFFFFF" };

export default function FelicitationsScreen() {
  const router = useRouter();
  const [progress, setProgress] = useState<Progress | null>(null);
  useEffect(() => {
    let active = true;
    loadProgress().then(async (value) => {
      const updated = { ...value, congratulationsSeen: true };
      await saveProgress(updated);
      if (active) setProgress(updated);
    }).catch(() => { if (active) setProgress(null); });
    return () => { active = false; };
  }, []);
  if (!progress) return <SafeAreaView style={styles.centered}><ActivityIndicator color={colors.green} /></SafeAreaView>;
  const text = labels[progress.language];
  return (
    <SafeAreaView style={styles.centered}>
      <View style={styles.mark}><Text style={styles.markText}>★</Text></View>
      <Text style={styles.eyebrow}>SUNUGAL · 14 / 14</Text>
      <Text style={styles.title}>{text.congratulationsTitle}</Text>
      <Text style={styles.message}>{text.congratulationsMessage}</Text>
      <Pressable accessibilityRole="button" onPress={() => router.replace("/")} style={styles.button}>
        <Text style={styles.buttonText}>{text.infiniteStart}</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  centered: { flex: 1, backgroundColor: colors.cream, alignItems: "center", justifyContent: "center", padding: 28 },
  mark: { width: 82, height: 82, borderRadius: 29, backgroundColor: colors.lime, alignItems: "center", justifyContent: "center", marginBottom: 24 },
  markText: { color: colors.green, fontSize: 48, fontWeight: "900" },
  eyebrow: { color: colors.green, fontSize: 10, fontWeight: "900", letterSpacing: 2 },
  title: { color: colors.ink, fontSize: 30, lineHeight: 37, fontWeight: "900", textAlign: "center", marginTop: 14 },
  message: { color: colors.muted, fontSize: 14, lineHeight: 22, textAlign: "center", marginTop: 12, maxWidth: 420 },
  button: { minHeight: 56, borderRadius: 17, backgroundColor: colors.ink, alignItems: "center", justifyContent: "center", paddingHorizontal: 22, marginTop: 28 },
  buttonText: { color: colors.white, fontSize: 14, fontWeight: "900" },
});