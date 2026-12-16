const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const read = (file) => fs.readFileSync(path.join(__dirname, "..", file), "utf8");

test("native persistence uses AsyncStorage and contains no browser globals", () => {
  const storage = read("src/storage.ts");
  assert.ok(storage.includes("@react-native-async-storage/async-storage"));
  assert.ok(storage.includes("AsyncStorage.getItem"));
  assert.ok(storage.includes("AsyncStorage.setItem"));
  assert.doesNotMatch(storage, /\b(window|document|navigator|localStorage)\b/);
});

test("native navigation, quiz logic, and regional map use React Native and Expo Router", () => {
  const home = read("app/index.tsx");
  const quiz = read("app/quiz.tsx");
  const map = read("app/carte.tsx");
  for (const screen of [home, quiz, map]) {
    assert.ok(screen.includes('from "react-native"'));
    assert.ok(screen.includes('from "expo-router"'));
    assert.doesNotMatch(screen, /\b(window|document|navigator|localStorage)\b/);
  }
  assert.ok(home.includes('pathname: "/quiz"'));
  assert.ok(home.includes('pathname: "/carte"'));
  assert.ok(quiz.includes("getDailyQuestions"));
  assert.ok(quiz.includes("shuffleChoices"));
  assert.ok(map.includes("getUnlockedRegionCount"));
});

test("web-only document entrypoint remains isolated from native screens", () => {
  const html = read("app/+html.tsx");
  assert.ok(html.includes("serviceWorker"));
  assert.ok(html.includes("useServerDocumentContext"));
  const config = JSON.parse(read("app.json")).expo;
  assert.equal(config.android.package, "com.sunugal.app");
});

test("Android APK release workflow signs, verifies, and publishes a stable download asset", () => {
  const workflow = read(".github/workflows/android-apk-release.yml");
  for (const secret of ["ANDROID_KEYSTORE_BASE64", "ANDROID_KEYSTORE_PASSWORD", "ANDROID_KEY_ALIAS", "ANDROID_KEY_PASSWORD"]) {
    assert.ok(workflow.includes("secrets." + secret));
  }
  assert.ok(workflow.includes(":app:assembleRelease"));
  assert.ok(workflow.includes("apksigner"));
  assert.ok(workflow.includes("softprops/action-gh-release"));
  assert.ok(workflow.includes("Sunugal.apk"));
  const home = read("app/index.tsx");
  assert.ok(home.includes('Platform.OS === "android"'));
  assert.ok(home.includes("releases/latest/download/Sunugal.apk"));
  assert.ok(home.includes("Wolof (à vérifier)"));
});

test("Android update checker validates the release APK and retries when the app returns to foreground", () => {
  const checker = read("components/UpdateChecker.tsx");
  assert.ok(checker.includes('AppState.addEventListener("change"'));
  assert.ok(checker.includes('asset.name === "Sunugal.apk"'));
  assert.ok(checker.includes('apkUrl.startsWith(APK_URL_PREFIX)'));
  assert.ok(checker.includes('apkUrl.endsWith("/Sunugal.apk")'));
  assert.ok(checker.includes("CHECK_INTERVAL_MS"));
  assert.ok(checker.includes("release.prerelease"));
  assert.ok(checker.includes("promptedVersion === latestVersion"));
  assert.ok(checker.includes("Linking.openURL(apkUrl)"));
  assert.ok(checker.includes("Le téléchargement de l'APK va commencer"));
  assert.doesNotMatch(checker, /releases\/latest\/download\/Sunugal\.apk/);
});


test("quiz exposes a categorized question-report flow using the native share sheet", () => {
  const quiz = read("app/quiz.tsx");
  const translations = read("src/i18n.ts");
  assert.ok(quiz.includes("Alert.alert(text.reportTitle"));
  assert.ok(quiz.includes("Share.share({ title: text.reportTitle, message }"));
  assert.ok(quiz.includes("question.id"));
  assert.ok(quiz.includes("question.region"));
  assert.ok(quiz.includes("question.reponse"));
  assert.ok(quiz.includes("onPress={reportQuestion}"));
  for (const key of ["reportQuestion", "reportAnswer", "reportExplanationOption", "reportWording", "reportOther"]) {
    assert.ok(translations.includes(key + ":"));
  }
  assert.ok(translations.includes("À vérifier — libellés wolof du signalement."));
});
