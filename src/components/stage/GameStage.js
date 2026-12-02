import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Defs, Pattern, RadialGradient, Rect, Stop } from "react-native-svg";

import { useExitConfirm } from "../ExitConfirm";
import { stageFor } from "./stages";

export { STAGES, stageFor } from "./stages";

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
 * frenzy glow) above the floor and below the game. `confirmExit` is false
 * until a round is under way, so backing out of a start card never asks.
 */
export default function GameStage({ theme, onExitAsk, confirmExit = true, backdrop, children }) {
  const insets = useSafeAreaInsets();
  const exitPrompt = useExitConfirm({ onAsk: onExitAsk, theme, active: confirmExit });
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
