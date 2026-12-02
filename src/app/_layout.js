import "../../global.css";

import {
  Baloo2_500Medium,
  Baloo2_600SemiBold,
  Baloo2_700Bold,
  Baloo2_800ExtraBold,
} from "@expo-google-fonts/baloo-2";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useState } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

import AnimatedSplash, { SPLASH_MAX_MS } from "../components/AnimatedSplash";
import { markRevealed } from "../lib/launch";
import { initSound } from "../lib/sound";
import useHydrated from "../lib/useHydrated";

import { useGameStore } from "../store/useGameStore";
import { NIGHT } from "../theme";

const SPLASH_FIELD = NIGHT.base; // the native splash, root view and intro colour

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Baloo2_500Medium,
    Baloo2_600SemiBold,
    Baloo2_700Bold,
    Baloo2_800ExtraBold,
  });

  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync().catch(() => {});
  }, [loaded, error]);

  useEffect(() => {
    initSound();
  }, []);

  const hydrated = useHydrated();
  const onboarded = useGameStore((s) => s.onboarded);
  // What shows behind screens while they slide (going back, swiping back): the
  // night shell colour, the same as the native splash.
  const backdrop = SPLASH_FIELD;
  // The animated splash plays once per launch, until its cast has gathered
  // (it calls onShown), or SPLASH_MAX_MS at most.
  const [splashDone, setSplashDone] = useState(false);
  const finishSplash = useCallback(() => setSplashDone(true), []);
  useEffect(() => {
    const id = setTimeout(finishSplash, SPLASH_MAX_MS);
    return () => clearTimeout(id);
  }, [finishSplash]);

  // The splash leaves once its minimum time is up (or it's tapped) and saved
  // progress has loaded; the first screen then plays its entrance underneath.
  const revealed = splashDone && hydrated;
  useEffect(() => {
    if (revealed) markRevealed();
  }, [revealed]);

  if (!loaded && !error) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: backdrop }}>
      <SafeAreaProvider>
        <StatusBar style="light" />
        {/* Routes wait for saved progress, so first-run checks see the real state. */}
        {hydrated && (
          <Stack
            screenOptions={{
              headerShown: false,
              animation: "slide_from_right",
              contentStyle: { backgroundColor: backdrop },
            }}
          >
            {/* First launch: the intro screens come before everything else. */}
            <Stack.Protected guard={onboarded} redirectTo="/onboarding">
              <Stack.Screen name="(tabs)" options={{ animation: "fade" }} />
              <Stack.Screen name="account" options={{ animation: "slide_from_bottom" }} />
              {/* Opened from the buddy button on Home; Trophies and Settings open from Profile. */}
              <Stack.Screen name="profile" />
              <Stack.Screen name="awards" />
              <Stack.Screen name="settings" />
            </Stack.Protected>
            <Stack.Protected guard={!onboarded}>
              {/* Hello → email → code → buddy, each its own screen (see onboarding/_layout). */}
              <Stack.Screen name="onboarding" options={{ animation: "fade" }} />
            </Stack.Protected>
            {/* Swiping back would fight the in-game swipe gestures. */}
            <Stack.Screen name="games/fusion" options={{ gestureEnabled: false }} />
            <Stack.Screen name="games/color-catch" options={{ gestureEnabled: false }} />
          </Stack>
        )}
        <AnimatedSplash
          done={revealed}
          onShown={finishSplash}
          onSkip={() => hydrated && setSplashDone(true)}
        />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
