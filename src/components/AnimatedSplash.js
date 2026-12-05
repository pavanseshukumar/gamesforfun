import { LinearGradient } from "expo-linear-gradient";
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
import { scheduleOnRN } from "react-native-worklets";

import { MASCOTS } from "../games/buddies";
import { settle } from "../lib/motion";
import { display, FONTS, INK } from "../theme";
import { GOLD, MUTED } from "./BuddyPage";
import Mascot from "./Mascot";
import BuddyField, { BUDDY_ORDER, introPose } from "./onboarding/BuddyField";

/** The longest the opening may hold the app back (if its animation never finishes). */
export const SPLASH_MAX_MS = 4500;

const HOLD_MS = 600; // the finished picture stays this long before the app takes over
const DROP_MS = 460;
const STEP_MS = 90;
const ARRIVE_MS = 680;
const NEXT_BUDDY_MS = 240;

/** PLAYZO as toy blocks, one per buddy colour (a rainbow), each set down a little crooked. */
const BLOCKS = [
  { letter: "P", buddy: "bun", tilt: -6 },
  { letter: "L", buddy: "kit", tilt: 4 },
  { letter: "A", buddy: "peep", tilt: -3 },
  { letter: "Y", buddy: "rex", tilt: 5 },
  { letter: "Z", buddy: "hoot", tilt: -4 },
  { letter: "O", buddy: "mochi", tilt: 6 },
];
const ARRIVE_AT = 200 + BLOCKS.length * STEP_MS + DROP_MS - 80;

/**
 * How each buddy gets onto the blocks, picked at random every launch:
 * drop: floats down from above; walk: strolls in along the top from one side;
 * hop: one big arcing hop in from the side; roll: rolls in like a ball;
 * sway: floats down, then rocks side to side as it settles.
 */
const ACTIONS = ["drop", "walk", "hop", "roll", "sway"];
const MOODS = ["happy", "cheer", "wow"];
/** Where the buddies stand, in block units (0 = over P, 5 = over O), by how many there are. */
const SPOTS = { 1: [[1], [2.5], [4]], 2: [[1, 4]], 3: [[0.5, 2.5, 4.5]] };

const pick = (list) => list[Math.floor(Math.random() * list.length)];

/** Today's cast for the splash: one to three different buddies, each with its own way in. */
function castSplash() {
  const count = pick([1, 2, 2, 3]);
  const spots = pick(SPOTS[count]);
  const pool = [...BUDDY_ORDER];
  return spots.map((spot) => {
    const buddy = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
    const action = pick(ACTIONS);
    return {
      buddy,
      spot,
      action,
      // Walkers come in from their own end of the row (the middle one picks a side).
      side: spot < 2.5 ? -1 : spot > 2.5 ? 1 : pick([-1, 1]),
      mood: action === "walk" || action === "roll" ? "happy" : pick(MOODS),
    };
  });
}

/** One buddy arriving on top of the blocks; the last one reports when it has landed. */
function Arrival({ buddy, spot, action, side, mood, i, size, gap, rowTop, width, onLanded }) {
  const p = useSharedValue(0);
  const rock = useSharedValue(0);
  const b = Math.round(size * 1.6);
  useEffect(() => {
    const landed = onLanded
      ? (finished) => {
          "worklet";
          if (finished) scheduleOnRN(onLanded);
        }
      : undefined;
    p.set(withDelay(ARRIVE_AT + i * NEXT_BUDDY_MS, settle(1, ARRIVE_MS, landed)));
    if (action === "sway") {
      rock.set(
        withDelay(
          ARRIVE_AT + i * NEXT_BUDDY_MS + ARRIVE_MS - 150,
          withTiming(1, { duration: 1400 }),
        ),
      );
    }
  }, [p, rock, i, action, onLanded]);

  const style = useAnimatedStyle(() => {
    const t = p.value;
    const fade = Math.min(1, t * 3);
    if (action === "walk") {
      return { opacity: fade, transform: [{ translateX: (1 - t) * side * width * 0.75 }] };
    }
    if (action === "roll") {
      return {
        opacity: fade,
        transform: [
          { translateX: (1 - t) * side * width * 0.75 },
          { rotate: `${(1 - t) * side * 360}deg` },
        ],
      };
    }
    if (action === "hop") {
      return {
        opacity: fade,
        transform: [
          { translateX: (1 - t) * side * width * 0.6 },
          { translateY: -Math.sin(t * Math.PI) * b * 0.9 },
        ],
      };
    }
    // drop and sway float down; sway then rocks, easing to rest.
    const tilt = action === "sway" ? Math.sin(rock.value * Math.PI * 4) * 9 * (1 - rock.value) : 0;
    return {
      opacity: Math.min(1, t * 2),
      transform: [{ translateY: (1 - t) * -b * 0.8 }, { rotate: `${tilt}deg` }],
    };
  });

  const x = width / 2 + (spot - (BLOCKS.length - 1) / 2) * (size + gap) - b / 2;
  return (
    <View
      pointerEvents="none"
      // Feet resting on the blocks' top edge.
      style={{ position: "absolute", left: x, top: rowTop + size * 0.12 - b * 1.1 }}
    >
      <Animated.View style={style}>
        <Mascot variant={buddy} size={b} mood={mood} pose={introPose(buddy).pose} animated={false} />
      </Animated.View>
    </View>
  );
}

/** One block: drops in from above and tips onto its angle as it lands. */
function Block({ letter, buddy, tilt, i, size }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withDelay(200 + i * STEP_MS, settle(1, DROP_MS)));
  }, [t, i]);
  const style = useAnimatedStyle(() => ({
    opacity: Math.min(1, t.value * 1.6),
    transform: [{ translateY: (1 - t.value) * -size * 0.9 }, { rotate: `${tilt * t.value}deg` }],
  }));
  const m = MASCOTS[buddy];
  return (
    <Animated.View
      style={[
        {
          width: size,
          height: size,
          borderRadius: size * 0.26,
          shadowColor: "#000",
          shadowOpacity: 0.35,
          shadowRadius: 10,
          shadowOffset: { width: 0, height: 6 },
          elevation: 8,
        },
        style,
      ]}
    >
      <LinearGradient
        colors={[m.light, m.base]}
        start={{ x: 0.2, y: 0 }}
        end={{ x: 0.8, y: 1 }}
        style={{
          flex: 1,
          borderRadius: size * 0.26,
          alignItems: "center",
          justifyContent: "center",
          // A darker lip along the bottom makes each one read as a solid block.
          borderBottomWidth: size * 0.08,
          borderBottomColor: m.dark,
        }}
      >
        <Text
          style={[
            display(Math.round(size * 0.62)),
            { color: INK, marginTop: size * 0.06, includeFontPadding: false },
          ]}
        >
          {letter}
        </Text>
      </LinearGradient>
    </Animated.View>
  );
}

/**
 * The opening: PLAYZO spelled in chunky toy blocks, one per buddy colour,
 * dropping in one after another and settling a little crooked. The blocks are
 * a stage: then one to three random buddies arrive on top of them, each in its
 * own random way (see ACTIONS), so no two launches look alike. Once the last
 * buddy has landed it hands over to the app (`onShown`); tapping skips it.
 */
export default function AnimatedSplash({ done, onSkip, onShown }) {
  const { width, height } = useWindowDimensions();
  const [gone, setGone] = useState(false);
  const exit = useSharedValue(0);
  const words = useSharedValue(0);
  const [cast] = useState(castSplash);

  const gap = 8;
  const size = Math.round(Math.min(72, (width - 48 - gap * (BLOCKS.length - 1)) / BLOCKS.length));
  const rowTop = Math.round(height * 0.52);

  // Once the last buddy has landed, hold a beat, then tell the app it may take over.
  // (Startup work can stall the first frames, so this follows the animation, not a clock.)
  const [landed, setLanded] = useState(false);
  const onLanded = useCallback(() => setLanded(true), []);
  useEffect(() => {
    if (!landed) return undefined;
    const id = setTimeout(() => onShown?.(), HOLD_MS);
    return () => clearTimeout(id);
  }, [landed, onShown]);

  useEffect(() => {
    words.set(withDelay(ARRIVE_AT + 200, settle(1, 520)));
  }, [words]);

  useEffect(() => {
    if (!done) return undefined;
    exit.set(
      withTiming(1, {
        duration: 400,
        easing: Easing.inOut(Easing.cubic),
        reduceMotion: ReduceMotion.System,
      }),
    );
    const id = setTimeout(() => setGone(true), 430);
    return () => clearTimeout(id);
  }, [done, exit]);

  const sceneStyle = useAnimatedStyle(() => ({ opacity: 1 - exit.value }));
  const wordsStyle = useAnimatedStyle(() => ({
    opacity: words.value,
    transform: [{ translateY: (1 - words.value) * 10 }],
  }));

  if (gone) return null;

  return (
    <Animated.View
      pointerEvents={done ? "none" : "auto"}
      onStartShouldSetResponder={() => !done}
      onResponderGrant={onSkip}
      accessibilityLabel="Playzo is starting. Tap to skip."
      style={[StyleSheet.absoluteFill, { zIndex: 50 }, sceneStyle]}
    >
      <BuddyField
        buddy={cast[0].buddy}
        lightTop={`${Math.round(((rowTop - size) / height) * 100)}%`}
        lightIn
      >
        <View
          accessibilityRole="header"
          accessibilityLabel="Playzo"
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: rowTop,
            flexDirection: "row",
            justifyContent: "center",
            gap,
          }}
        >
          {BLOCKS.map((b, i) => (
            <Block key={b.letter} {...b} i={i} size={size} />
          ))}
        </View>

        {cast.map((c, i) => (
          <Arrival
            key={c.buddy}
            {...c}
            i={i}
            size={size}
            gap={gap}
            rowTop={rowTop}
            width={width}
            onLanded={i === cast.length - 1 ? onLanded : undefined}
          />
        ))}

        <Animated.View
          style={[
            {
              position: "absolute",
              left: 24,
              right: 24,
              top: rowTop + size + 36,
              alignItems: "center",
            },
            wordsStyle,
          ]}
        >
          <Text
            style={{
              fontFamily: FONTS.black,
              fontSize: 12,
              letterSpacing: 1.4,
              color: GOLD,
              textTransform: "uppercase",
            }}
          >
            Bite-size games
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
            Big fun, one tap away
          </Text>
        </Animated.View>
      </BuddyField>
    </Animated.View>
  );
}
