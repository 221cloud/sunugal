import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import UpdateChecker from "../components/UpdateChecker";

export default function RootLayout() {
  return (
    <>
      <StatusBar style="dark" />
      <UpdateChecker />
      <Stack screenOptions={{ headerShown: false }} />
    </>
  );
}
