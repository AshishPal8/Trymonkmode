import "../global.css";
import React, { useEffect } from "react";
import { ActivityIndicator, AppState, View } from "react-native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import * as Linking from "expo-linking";
import { useFonts } from "expo-font";
import { Caveat_500Medium, Caveat_700Bold } from "@expo-google-fonts/caveat";
import {
  GeistMono_600SemiBold,
  GeistMono_700Bold,
} from "@expo-google-fonts/geist-mono";
import { useUserStore } from "../stores/userStore";
import { useFocusStore } from "../stores/focusStore";
import { LandingView } from "../components/landing/LandingView";
import { ToastHost } from "../components/ui/Toast";
import { DialogHost } from "../components/ui/Dialog";
import { processAuthSuccess } from "../lib/authHelper";
import { setupNotifications } from "../lib/notifications";
import { startOfflineSync } from "../lib/offline";
import { useColors } from "../lib/theme";

export default function RootLayout() {
  const { isAuthenticated, isCheckingAuth, checkAuthSession, refreshProfile } =
    useUserStore();
  const pomodoro = useUserStore((s) => s.user.pomodoro);
  const c = useColors();
  // Fonts are bundled with the app, so they load offline too.
  const [fontsLoaded] = useFonts({
    Caveat_500Medium,
    Caveat_700Bold,
    GeistMono_600SemiBold,
    GeistMono_700Bold,
  });

  useEffect(() => {
    checkAuthSession();
    setupNotifications();
    startOfflineSync();

    const handleDeepLink = async ({ url }: { url: string }) => {
      if (
        url &&
        (url.includes("google_auth=success") || url.includes("token="))
      )
        await processAuthSuccess(url);
    };
    const linkSub = Linking.addEventListener("url", handleDeepLink);
    Linking.getInitialURL().then((url) => {
      if (url) handleDeepLink({ url });
    });

    // Back in the app: finish a timer that ran out, and refresh XP/streak.
    const appSub = AppState.addEventListener("change", (state) => {
      if (state !== "active") return;
      useFocusStore.getState().check();
      if (useUserStore.getState().isAuthenticated) refreshProfile();
    });
    return () => {
      linkSub.remove();
      appSub.remove();
    };
  }, [checkAuthSession, refreshProfile]);

  // Timer lengths follow the account (same as the web app).
  useEffect(() => {
    if (pomodoro) useFocusStore.getState().applySettings(pomodoro);
  }, [pomodoro]);

  if (isCheckingAuth || !fontsLoaded) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: "#000",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <ActivityIndicator size="large" color="#0052FF" />
      </View>
    );
  }

  if (!isAuthenticated) {
    return (
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <LandingView />
        <DialogHost />
        <ToastHost />
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style={c.isDark ? "light" : "dark"} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: c.bg },
          animation: "fade",
        }}
      >
        <Stack.Screen name="(tabs)" />
      </Stack>
      <DialogHost />
      <ToastHost />
    </SafeAreaProvider>
  );
}
