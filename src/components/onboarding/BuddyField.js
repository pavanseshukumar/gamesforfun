import { useEffect, useId } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";

import { MASCOTS } from "../../games/buddies";
import { settle } from "../../lib/motion";
import { INK } from "../../theme";

/** The cast in picker order. */
export const BUDDY_ORDER = Object.keys(MASCOTS);

/** One line of personality per buddy, shown under its name in the picker. */
export const TAGLINES = {
  mochi: "Soft, sweet and always up for a game.",
  bun: "Hops to the front of every line.",
  rex: "Big roar, even bigger heart.",
  pom: "Fetches every star in sight.",
  pengu: "Cool as ice, never gives up.",
  kit: "Quick, clever and a little sneaky.",
  peep: "Tiny wings, huge cheers.",
  koko: "Calm, cuddly and great at puzzles.",
  hop: "Jumps for joy at every win.",
  hoot: "The wise one. Knows every answer.",
};

const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** Ink on every buddy colour except the dark ones (Pengu), which take white. */
export const toneFor = (key) =>
  luminance(MASCOTS[key]?.base ?? "#FFFFFF") < 0.12 ? "#FFFFFF" : INK;

const BASES = BUDDY_ORDER.map((k) => MASCOTS[k].base);
const TONES = BUDDY_ORDER.map(toneFor);
const STOPS = BUDDY_ORDER.map((_, i) => i);

/** Text colour that follows a picker `progress` (fractional buddy index). */
export function useToneStyle(progress) {
  return useAnimatedStyle(() => ({ color: interpolateColor(progress.value, STOPS, TONES) }));
}

/**
 * Where the hero buddy stands. The splash and the first intro screen share
 * this, so the buddy on the splash is exactly where the picker's buddy appears.
 * @returns {{ top: number, height: number, size: number }} top/height of the stage band
 */
export function stageLayout(width, height, insetTop, insetBottom = 0) {
  const top = insetTop + 64; // below the 64pt header row
  // The stage takes whatever the header, the name block (~170) and the
  // footer actions (~140) leave, so the screen has no dead band.
  const free = height - top - insetBottom - 170 - 140;
  const band = Math.round(Math.max(220, Math.min(free, 460)));
  const size = Math.round(Math.min(width * 0.62, band * 0.74, 270));
  return { top, height: band, size };
}

/**
 * Full-bleed colour field in a buddy's colour, with a soft pool of light behind
 * the stage. Pass `buddy` for a still field, or `progress` (a shared value, the
 * fractional index into BUDDY_ORDER) to flood smoothly between buddies.
 */
export default function BuddyField({
  buddy = "mochi",
  progress = null,
  lightTop,
  lightIn = false, // fade the light pool in (the splash starts as the flat native field)
  children,
}) {
  const animated = useAnimatedStyle(() => {
    if (!progress) return {};
    return { backgroundColor: interpolateColor(progress.value, STOPS, BASES) };
  });
  const light = useSharedValue(lightIn ? 0 : 1);
  useEffect(() => {
    if (lightIn) light.set(settle(1, 600));
  }, [lightIn, light]);
  const lightStyle = useAnimatedStyle(() => ({ opacity: light.value }));
  const still = { backgroundColor: MASCOTS[buddy]?.base ?? BASES[0] };
  const gid = `field-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <View style={{ flex: 1 }}>
      <Animated.View style={[StyleSheet.absoluteFill, still, animated]} />
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, lightStyle]}>
        <Svg width="100%" height="100%">
          <Defs>
            <RadialGradient
              id={gid}
              cx="50%"
              cy={lightTop ?? "34%"}
              rx="80%"
              ry="48%"
              fx="50%"
              fy={lightTop ?? "34%"}
            >
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.62" />
              <Stop offset="0.55" stopColor="#FFFFFF" stopOpacity="0.16" />
              <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${gid})`} />
        </Svg>
      </Animated.View>
      {children}
    </View>
  );
}
