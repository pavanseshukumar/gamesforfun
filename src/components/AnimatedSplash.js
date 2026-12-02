import { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle } from "react-native-svg";
import { scheduleOnRN } from "react-native-worklets";

import { createRng } from "../lib/random";
import { settle } from "../lib/motion";
import { display, FONTS } from "../theme";
import { GOLD, MUTED } from "./BuddyPage";
import Mascot from "./Mascot";
import BuddyField, { BUDDY_ORDER } from "./onboarding/BuddyField";

/** The longest the opening may hold the app back (if its animation never finishes). */
export const SPLASH_MAX_MS = 4500;
/** How long the whole cast stays on screen once the last buddy has joined. */
const HOLD_MS = 450;
const EXIT_MS = 420;
/** The brand's own buddy: its colour is the glow at the centre of the ring. */
export const SPLASH_BUDDY = "mochi";

const STEP_MS = 70; // between one buddy joining the ring and the next
const JOIN_MS = 520;
const DRIFT = -0.5; // radians the ring turns while it settles

/** Faint stars on the night, the same every launch. */
const STARS = (() => {
  const rng = createRng(7);
  return Array.from({ length: 26 }, () => ({
    x: rng(),
    y: rng(),
    r: 0.8 + rng() * 1.6,
    o: 0.18 + rng() * 0.4,
  }));
})();

/** Fades in while gliding up a little. */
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

/** One buddy on the orbit: joins with a fade and grow, and rides the ring's drift. */
function Orbiter({ k, i, count, cx, cy, radius, size, turn, onJoined }) {
  const t = useSharedValue(0);
  useEffect(() => {
    // The last buddy reports when it has landed: startup work can stall the
    // first frames, so the splash waits for the real animation, not a clock.
    const landed = onJoined
      ? (finished) => {
          "worklet";
          if (finished) scheduleOnRN(onJoined);
        }
      : undefined;
    t.set(withDelay(200 + i * STEP_MS, settle(1, JOIN_MS, landed)));
  }, [t, i, onJoined]);
  const base = -Math.PI / 2 + (i / count) * Math.PI * 2;
  const style = useAnimatedStyle(() => {
    const a = base + turn.value;
    // Each buddy slides in from a little further out as it appears.
    const r = radius + (1 - t.value) * size * 0.5;
    return {
      opacity: t.value,
      transform: [
        { translateX: cx + Math.cos(a) * r - size / 2 },
        { translateY: cy + Math.sin(a) * r - size * 0.55 },
        { scale: 0.7 + 0.3 * t.value },
      ],
    };
  });
  return (
    <Animated.View style={[{ position: "absolute", left: 0, top: 0 }, style]}>
      <Mascot variant={k} size={size} mood="happy" animated={false} />
    </Animated.View>
  );
}

/**
 * The opening: the whole cast gathers on a gold dotted orbit (the same dotted
 * trail as Home's quests) around the PLAYZO wordmark, under a night sky. The
 * ring drifts into place as each buddy joins, then everything fades into the app.
 * Tapping skips it.
 */
export default function AnimatedSplash({ done, onSkip, onShown }) {
  const { width, height } = useWindowDimensions();
  const [gone, setGone] = useState(false);
  const exit = useSharedValue(0);
  const turn = useSharedValue(DRIFT);
  const ring = useSharedValue(0);

  const radius = Math.round(Math.min(width * 0.36, height * 0.2));
  const size = Math.round(radius * 0.44);
  const cx = width / 2;
  const cy = Math.round(height * 0.46);
  const wordSize = Math.min(48, Math.round(radius * 0.3));

  const wordStyle = useRise(520, 12);
  const tagStyle = useRise(760, 10);

  // Once the cast is complete, hold a beat, then tell the app it may take over.
  const [joined, setJoined] = useState(false);
  const onJoined = useCallback(() => setJoined(true), []);
  useEffect(() => {
    if (!joined) return undefined;
    const id = setTimeout(() => onShown?.(), HOLD_MS);
    return () => clearTimeout(id);
  }, [joined, onShown]);

  useEffect(() => {
    turn.set(settle(0, 1500));
    ring.set(settle(1, 700));
  }, [turn, ring]);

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

  // On the way out the ring opens a little as it fades.
  const sceneStyle = useAnimatedStyle(() => ({ opacity: 1 - exit.value }));
  const castStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 + exit.value * 0.08 }] }));
  const orbitStyle = useAnimatedStyle(() => ({
    opacity: ring.value,
    transform: [{ scale: 0.92 + 0.08 * ring.value }],
  }));

  if (gone) return null;

  const box = radius * 2 + 8;

  return (
    <Animated.View
      pointerEvents={done ? "none" : "auto"}
      onStartShouldSetResponder={() => !done}
      onResponderGrant={onSkip}
      accessibilityLabel="Playzo is starting. Tap to skip."
      style={[StyleSheet.absoluteFill, { zIndex: 50 }, sceneStyle]}
    >
      <BuddyField buddy={SPLASH_BUDDY} lightTop={`${Math.round((cy / height) * 100)}%`} lightIn>
        <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
          {STARS.map((s, i) => (
            <Circle
              key={i}
              cx={s.x * width}
              cy={s.y * height}
              r={s.r}
              fill="#FFFFFF"
              opacity={s.o}
            />
          ))}
        </Svg>

        <Animated.View style={[StyleSheet.absoluteFill, castStyle]}>
          {/* The gold dotted orbit the cast stands on. */}
          <Animated.View
            style={[
              {
                position: "absolute",
                left: cx - box / 2,
                top: cy - box / 2,
                width: box,
                height: box,
              },
              orbitStyle,
            ]}
          >
            <Svg width={box} height={box}>
              <Circle
                cx={box / 2}
                cy={box / 2}
                r={radius}
                fill="none"
                stroke={GOLD}
                strokeOpacity={0.55}
                strokeWidth={4}
                strokeLinecap="round"
                strokeDasharray="0 13"
              />
            </Svg>
          </Animated.View>

          {BUDDY_ORDER.map((k, i) => (
            <Orbiter
              key={k}
              k={k}
              i={i}
              count={BUDDY_ORDER.length}
              cx={cx}
              cy={cy}
              radius={radius}
              size={size}
              turn={turn}
              onJoined={i === BUDDY_ORDER.length - 1 ? onJoined : undefined}
            />
          ))}

          {/* The wordmark at the heart of the ring. */}
          <View
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: cy - wordSize * 0.625, // display() lines are 1.25× tall: centre on the ring
              alignItems: "center",
            }}
          >
            <Animated.View style={wordStyle}>
              <Text style={[display(wordSize), { letterSpacing: 2, color: "#FFFFFF" }]}>
                PLAYZO<Text style={{ color: GOLD }}>.</Text>
              </Text>
            </Animated.View>
          </View>
        </Animated.View>

        <View
          style={{
            position: "absolute",
            top: cy + radius + size * 0.9,
            left: 24,
            right: 24,
            alignItems: "center",
          }}
        >
          <Animated.View style={[{ alignItems: "center" }, tagStyle]}>
            <Text
              style={{
                fontFamily: FONTS.black,
                fontSize: 12,
                letterSpacing: 1.4,
                color: GOLD,
                textTransform: "uppercase",
              }}
            >
              {BUDDY_ORDER.length} buddies are waiting
            </Text>
            <Text
              style={{
                marginTop: 4,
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
