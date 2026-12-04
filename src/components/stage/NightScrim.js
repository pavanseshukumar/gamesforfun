import { StyleSheet, View } from "react-native";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";

import { stageFor } from "./stages";

/**
 * The night layer behind the start, pause and result screens: the board dims
 * and the game's accent glows softly where the buddy stands. Purely visual.
 */
// `dim`: how much of the board it hides (0.86 lets the round show faintly; the
// Leave prompt and the result screen use SOLID so the game behind doesn't
// compete with them).
export const SOLID = 0.97;
export function NightScrim({ theme, glowAt = "32%", dim = 0.86 }) {
  const { accent } = stageFor(theme);
  const id = `night-glow-${theme ?? "app"}`;
  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { backgroundColor: `rgba(9,8,28,${dim})` }]}
    >
      <Svg width="100%" height="100%">
        <Defs>
          <RadialGradient id={id} cx="50%" cy={glowAt} rx="70%" ry="34%" fx="50%" fy={glowAt}>
            <Stop offset="0" stopColor={accent} stopOpacity="0.4" />
            <Stop offset="0.5" stopColor={accent} stopOpacity="0.12" />
            <Stop offset="1" stopColor={accent} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}
