import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Defs, Pattern, RadialGradient, Rect, Stop } from "react-native-svg";

import { useExitConfirm } from "../ExitConfirm";

/**
 * Night-stage palettes for redesigned games: a deep two-stop gradient and the
 * colour of the soft light falling from the top. One per game id.
 */
export const STAGES = {
  "tap-rush": { colors: ["#3B2472", "#1F1245"], light: "#FFB347" },
  memory: { colors: ["#213A8F", "#0F1A4A"], light: "#8FB8FF" },
  fusion: { colors: ["#0F5A4E", "#062B26"], light: "#6DECB9" },
  "color-catch": { colors: ["#142A4A", "#08101F"], light: "#5FD4FF" },
  "word-pop": { colors: ["#0B5A86", "#05213D"], light: "#7FE0FF" },
  // Bounce Buddy draws its own sky over this (see its Sky backdrop).
  bounce: { colors: ["#1E1A55", "#070926"], light: "#FFB3CF" },
};
const FALLBACK = STAGES["tap-rush"];
export const stageFor = (theme) => STAGES[theme] ?? FALLBACK;

/** The stage floor: deep gradient, a top light and a faint dot grid. `children` layer on top. */
export function StageBackdrop({ theme, children }) {
  const stage = stageFor(theme);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <LinearGradient colors={stage.colors} style={StyleSheet.absoluteFill} />
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs>
          <Pattern id="stageDots" width="22" height="22" patternUnits="userSpaceOnUse">
            <Circle cx="11" cy="11" r="1.3" fill="#FFFFFF" opacity="0.12" />
          </Pattern>
          <RadialGradient id="stageLight" cx="50%" cy="0%" r="75%">
            <Stop offset="0" stopColor={stage.light} stopOpacity="0.32" />
            <Stop offset="1" stopColor={stage.light} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#stageLight)" />
        <Rect width="100%" height="100%" fill="url(#stageDots)" />
      </Svg>
      {children}
    </View>
  );
}

/**
 * Full-screen, edge-to-edge game screen on a night stage (the premium redesign
 * look, replacing GradientScreen + GameHeader). Handles safe areas, the light
 * status bar and the "Leave the game?" prompt; `onExitAsk(asking)` lets a
 * real-time game pause behind that prompt. `backdrop` adds layers (e.g. a
 * frenzy glow) above the floor and below the game.
 */
export default function GameStage({ theme, onExitAsk, backdrop, children }) {
  const insets = useSafeAreaInsets();
  const exitPrompt = useExitConfirm({ onAsk: onExitAsk });
  return (
    <View
      style={{
        flex: 1,
        paddingTop: insets.top,
        paddingBottom: insets.bottom,
        backgroundColor: stageFor(theme).colors[1],
      }}
    >
      <StatusBar style="light" />
      <StageBackdrop theme={theme}>{backdrop}</StageBackdrop>
      {exitPrompt}
      {children}
    </View>
  );
}
