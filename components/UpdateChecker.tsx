import { useEffect } from "react";
import { Alert, Linking, Platform } from "react-native";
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
  const match = value.trim().replace(/^v/i, "").match(/^(\d+)\.(\d+)\.(\d+)/);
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

export default function UpdateChecker() {
  useEffect(() => {
    if (Platform.OS !== "android") return;

    let active = true;

    const checkForUpdate = async () => {
      try {
        const response = await fetch(
          "https://api.github.com/repos/221cloud/sunugal/releases/latest",
          {
            headers: {
              Accept: "application/vnd.github+json",
              "X-GitHub-Api-Version": "2022-11-28",
            },
          },
        );

        if (!response.ok) return;

        const release = (await response.json()) as GitHubRelease;
        const latestVersion = release.tag_name;

        if (
          !active ||
          release.draft ||
          release.prerelease ||
          !latestVersion ||
          !isNewerVersion(latestVersion, appConfig.expo.version)
        ) {
          return;
        }

        const apkUrl =
          release.assets?.find((asset) => asset.name === "Sunugal.apk")
            ?.browser_download_url ??
          "https://github.com/221cloud/sunugal/releases/latest/download/Sunugal.apk";

        if (!apkUrl.startsWith("https://github.com/221cloud/sunugal/")) return;

        const notes = release.body?.trim();
        const message = [
          `La version ${latestVersion} de Sunugal est disponible.`,
          notes ? `\n\nNotes de version :\n${notes.slice(0, 500)}` : "",
          "\n\nLe téléchargement ouvrira la page de la nouvelle APK. Android te demandera de confirmer son installation.",
        ].join("");

        Alert.alert("Mise à jour disponible", message, [
          { text: "Plus tard", style: "cancel" },
          {
            text: "Télécharger",
            onPress: () => {
              void Linking.openURL(apkUrl).catch(() => {
                Alert.alert(
                  "Téléchargement impossible",
                  "Vérifie ta connexion Internet puis réessaie depuis le lien de téléchargement de Sunugal.",
                );
              });
            },
          },
        ]);
      } catch {
        // Update checks are optional: keep the app usable when offline or GitHub is unavailable.
      }
    };

    void checkForUpdate();

    return () => {
      active = false;
    };
  }, []);

  return null;
}
