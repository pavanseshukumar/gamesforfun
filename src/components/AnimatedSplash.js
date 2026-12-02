import { useEffect, useState } from "react";
import { StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { settle } from "../lib/motion";
import { display, FONTS } from "../theme";
import { GOLD, MUTED } from "./BuddyPage";
import Mascot from "./Mascot";
import BuddyField, { auraColour, stageLayout } from "./onboarding/BuddyField";
import { Stand } from "./Podium";

/** How long the opening plays before the app may take over. */
export const SPLASH_MS = 1800;
const EXIT_MS = 380;
/** The brand's own buddy and colour field; also what the native splash shows. */
export const SPLASH_BUDDY = "mochi";

/** Fades in while gliding up a little: the only entrance the splash uses. */
function useRise(delay, distance) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withDelay(delay, settle(1, 600)));
  }, [t, delay]);
  return useAnimatedStyle(() => ({
    opacity: t.value,
    transform: [{ translateY: (1 - t.value) * distance }],
  }));
}

/**
 * Branded opening shown over the app while it starts. It is a still frame of
 * the first intro screen: Mochi stands on the brand colour field exactly where
 * the buddy picker's buddy stands, with PLAYZO where the buddy's name will be.
 * Once `done` is set it fades away, so first-run players see the picker
 * appear around Mochi, and everyone else fades straight into Home.
 */
export default function AnimatedSplash({ done, onSkip }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const stage = stageLayout(width, height, insets.top, insets.bottom);
  const [gone, setGone] = useState(false);
  const exit = useSharedValue(0);

  const buddyStyle = useRise(80, 18);
  const wordStyle = useRise(260, 12);
  const tagStyle = useRise(420, 10);

  useEffect(() => {
    if (!done) return undefined;
    exit.set(
      withTiming(1, {
        duration: EXIT_MS,
        easing: Easing.inOut(Easing.cubic),
        reduceMotion: ReduceMotion.System,
      }),
    );
    const id = setTimeout(() => setGone(true), EXIT_MS + 30);
    return () => clearTimeout(id);
  }, [done, exit]);

  const sceneStyle = useAnimatedStyle(() => ({ opacity: 1 - exit.value }));

  if (gone) return null;

  const lightTop = `${Math.round(((stage.top + stage.height / 2) / height) * 100)}%`;

  return (
    <Animated.View
      pointerEvents={done ? "none" : "auto"}
      // Tap anywhere to skip straight to the app.
      onStartShouldSetResponder={() => !done}
      onResponderGrant={onSkip}
      accessibilityLabel="Playzo is starting. Tap to skip."
      style={[StyleSheet.absoluteFill, { zIndex: 50 }, sceneStyle]}
    >
      <BuddyField buddy={SPLASH_BUDDY} lightTop={lightTop} lightIn>
        <View
          style={{
            position: "absolute",
            top: stage.top,
            left: 0,
            right: 0,
            height: stage.height,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Animated.View style={buddyStyle}>
            <Stand size={stage.size} colour={auraColour(SPLASH_BUDDY)} id="splash">
              <Mascot variant={SPLASH_BUDDY} size={stage.size} mood="happy" />
            </Stand>
          </Animated.View>
        </View>

        <View
          style={{
            position: "absolute",
            top: stage.top + stage.height,
            left: 24,
            right: 24,
            alignItems: "center",
          }}
        >
          <Animated.View style={wordStyle}>
            {/* Sits where the picker shows "Meet buddy n of m", so the words line up. */}
            <Text
              style={{
                fontFamily: FONTS.black,
                fontSize: 12,
                letterSpacing: 1.4,
                color: GOLD,
                textTransform: "uppercase",
                textAlign: "center",
              }}
            >
              Welcome to
            </Text>
            <Text
              style={[
                display(Math.min(60, Math.round(width * 0.15))),
                { letterSpacing: 2, color: "#FFFFFF" },
              ]}
            >
              PLAYZO<Text style={{ color: GOLD }}>.</Text>
            </Text>
          </Animated.View>
          <Animated.View style={tagStyle}>
            <Text
              style={{
                fontFamily: FONTS.semi,
                fontSize: 17,
                lineHeight: 24,
                color: MUTED,
                textAlign: "center",
              }}
            >
              Bite-size games, big fun
            </Text>
          </Animated.View>
        </View>
      </BuddyField>
    </Animated.View>
  );
}
