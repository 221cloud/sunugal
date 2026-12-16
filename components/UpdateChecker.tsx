import { useEffect } from "react";
import { Alert, AppState, Linking, Platform } from "react-native";
import appConfig from "../app.json";

type GitHubRelease = {
  tag_name?: string;
  draft?: boolean;
  prerelease?: boolean;
  body?: string | null;
  assets?: Array<{
    name?: string;
    browser_download_url?: string;
  }>;
};

function parseVersion(value: string): number[] | null {
  const match = value.trim().replace(/^v/i, "").match(/^(\d+)\.(\d+)\.(\d+)(?:[-+].*)?$/);
  return match ? match.slice(1).map(Number) : null;
}

function isNewerVersion(latest: string, current: string): boolean {
  const latestParts = parseVersion(latest);
  const currentParts = parseVersion(current);

  if (!latestParts || !currentParts) return false;

  for (let index = 0; index < 3; index += 1) {
    if (latestParts[index] > currentParts[index]) return true;
    if (latestParts[index] < currentParts[index]) return false;
  }

  return false;
}

const RELEASES_API =
  "https://api.github.com/repos/221cloud/sunugal/releases/latest";
const APK_URL_PREFIX = "https://github.com/221cloud/sunugal/releases/download/";
const CHECK_INTERVAL_MS = 5 * 60 * 1000;

export default function UpdateChecker() {
  useEffect(() => {
    if (Platform.OS !== "android") return;

    let active = true;
    let checking = false;
    let lastCheckAt = 0;
    let promptedVersion: string | null = null;

    const checkForUpdate = async (force = false) => {
      if (!active || checking || AppState.currentState !== "active") return;
      if (!force && Date.now() - lastCheckAt < CHECK_INTERVAL_MS) return;

      checking = true;
      lastCheckAt = Date.now();

      try {
        const response = await fetch(RELEASES_API, {
          headers: {
            Accept: "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
          },
        });

        if (!response.ok) return;

        const release = (await response.json()) as GitHubRelease;
        const latestVersion = release.tag_name;

        if (
          !active ||
          AppState.currentState !== "active" ||
          release.draft ||
          release.prerelease ||
          !latestVersion ||
          promptedVersion === latestVersion ||
          !isNewerVersion(latestVersion, appConfig.expo.version)
        ) {
          return;
        }

        const apkUrl = release.assets?.find(
          (asset) => asset.name === "Sunugal.apk",
        )?.browser_download_url;

        // Do not offer an update if the release does not contain its APK.
        if (
          !apkUrl ||
          !apkUrl.startsWith(APK_URL_PREFIX) ||
          !apkUrl.endsWith("/Sunugal.apk")
        ) {
          return;
        }

        promptedVersion = latestVersion;
        const notes = release.body?.trim();
        const message = [
          `La version ${latestVersion} de Sunugal est disponible (version installée : ${appConfig.expo.version}).`,
          notes ? `\n\nNouveautés :\n${notes.slice(0, 500)}` : "",
          "\n\nLe téléchargement de l'APK va commencer. Android te demandera ensuite de confirmer l'installation. Tes données restent dans l'application.",
        ].join("");

        Alert.alert("Mise à jour disponible", message, [
          { text: "Plus tard", style: "cancel" },
          {
            text: "Télécharger",
            onPress: () => {
              void Linking.openURL(apkUrl).catch(() => {
                promptedVersion = null;
                Alert.alert(
                  "Téléchargement impossible",
                  "Vérifie ta connexion Internet puis réessaie à la prochaine ouverture de Sunugal.",
                );
              });
            },
          },
        ]);
      } catch {
        // The update check is optional: Sunugal remains usable offline.
      } finally {
        checking = false;
      }
    };

    void checkForUpdate();

    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void checkForUpdate();
    });

    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  return null;
}
