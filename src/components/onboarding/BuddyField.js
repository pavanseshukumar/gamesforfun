import { useEffect, useId } from "react";
import { LinearGradient } from "expo-linear-gradient";
import { StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";

import { accentOf, MASCOTS } from "../../games/buddies";
import { settle } from "../../lib/motion";
import { NIGHT } from "../../theme";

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
  ollie: "Eight arms, so eight times the high fives.",
  bao: "Sleepy, snuggly, and secretly super fast.",
  ellie: "Never forgets a puzzle she has solved.",
  ziggy: "Dashes off in a blur of stripes.",
  nova: "Sprinkles a little magic on every win.",
};

/**
 * Each buddy's own pose in the intro, fitting its line above. It stays the same
 * whether or not the buddy is the one on show, so swiping never moves an arm.
 */
export const INTRO_POSES = {
  mochi: { pose: "wave", mood: "happy" },
  bun: { pose: "up", mood: "cheer" },
  rex: { pose: "up", mood: "wow" },
  pom: { pose: "hi", mood: "cheer" },
  pengu: { pose: "down", mood: "cool" },
  kit: { pose: "hi", mood: "happy" },
  peep: { pose: "up", mood: "cheer" },
  koko: { pose: "down", mood: "happy" },
  hop: { pose: "wave", mood: "cheer" },
  hoot: { pose: "wave", mood: "wow" },
  ollie: { pose: "up", mood: "cheer" },
  bao: { pose: "down", mood: "happy" },
  ellie: { pose: "hi", mood: "happy" },
  ziggy: { pose: "wave", mood: "cheer" },
  nova: { pose: "hi", mood: "happy" },
};

/** A buddy's intro pose (`{ pose, mood }`), for any key. */
export const introPose = (key) => INTRO_POSES[key] ?? INTRO_POSES.mochi;

/**
 * Text colour on a buddy's background. The shell is always the night field now,
 * so this is white for every buddy; kept as a function so screens stay keyed on it.
 */
export const toneFor = (key) => "#FFFFFF";

/** Text colour that follows a picker `progress` (always white on the night field). */
export function useToneStyle(progress) {
  return useAnimatedStyle(() => ({ color: "#FFFFFF" }));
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
 * The colour of a buddy's aura: its own colour, or its light shade for the dark
 * buddies whose colour would vanish into the night.
 */
export function auraColour(key) {
  const m = accentOf(key);
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(m.base.slice(i, i + 2), 16));
  return 0.299 * r + 0.587 * g + 0.114 * b < 90 ? m.light : m.base;
}

/** One buddy's aura: a soft pool of its colour behind where the buddy stands. */
function Aura({ colour, cx = "50%", cy, rx = "62%", ry = "30%", gid, progress, index }) {
  const style = useAnimatedStyle(() => {
    if (!progress) return { opacity: 1 };
    // In the picker, each buddy's aura fades in as it swipes into the middle.
    return { opacity: Math.max(0, 1 - Math.abs(progress.value - index)) };
  });
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>
      <Svg width="100%" height="100%">
        <Defs>
          <RadialGradient id={gid} cx={cx} cy={cy} rx={rx} ry={ry} fx={cx} fy={cy}>
            <Stop offset="0" stopColor={colour} stopOpacity="0.5" />
            <Stop offset="0.45" stopColor={colour} stopOpacity="0.18" />
            <Stop offset="1" stopColor={colour} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${gid})`} />
      </Svg>
    </Animated.View>
  );
}

/**
 * The app shell background: a deep night gradient (like the game stages, without
 * their dot grid), a faint light from the top, and the buddy as a soft aura
 * centred at `lightTop` (where the avatar stands). Pass `buddy` for one aura, or
 * `progress` (a shared value, the fractional index into BUDDY_ORDER) to cross-fade
 * the aura between buddies as the picker swipes.
 */
export default function BuddyField({
  buddy = "mochi",
  progress = null,
  around = null, // picker mode: the current index (draw only its neighbours' auras)
  lightTop,
  lightIn = false, // fade the aura in (the splash starts as the flat native colour)
  lightLeft, // where the aura sits across the screen (default the middle)
  small = false, // a tighter aura, for a small avatar (Home's corner buddy)
  children,
}) {
  const size = small ? { rx: "42%", ry: "20%" } : {};
  const light = useSharedValue(lightIn ? 0 : 1);
  useEffect(() => {
    if (lightIn) light.set(settle(1, 600));
  }, [lightIn, light]);
  const lightStyle = useAnimatedStyle(() => ({ opacity: light.value }));
  const cy = lightTop ?? "34%";
  const gid = `field-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  // A buddy's light shade reads as a glow on the night, even for dark buddies.
  const glow = (key) => auraColour(key);
  return (
    <View style={{ flex: 1, backgroundColor: NIGHT.base }}>
      <LinearGradient colors={[NIGHT.top, NIGHT.bottom]} style={StyleSheet.absoluteFill} />
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, lightStyle]}>
        <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
          <Defs>
            <RadialGradient id={`${gid}top`} cx="50%" cy="0%" r="70%">
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.1" />
              <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${gid}top)`} />
        </Svg>
        {progress ? (
          BUDDY_ORDER.map((key, i) =>
            // Only the buddies a swipe can reach from `around` need a layer: every
            // extra full-screen gradient is drawn on every frame of the swipe.
            around != null && Math.abs(i - around) > 1 ? null : (
              <Aura
                key={key}
                colour={glow(key)}
                cy={cy}
                gid={`${gid}${i}`}
                progress={progress}
                index={i}
              />
            ),
          )
        ) : (
          <Aura colour={glow(buddy)} cx={lightLeft} cy={cy} {...size} gid={`${gid}one`} />
        )}
      </Animated.View>
      {children}
    </View>
  );
}
