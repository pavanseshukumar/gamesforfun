import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useEffect } from "react";
import { Pressable, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { playRoute } from "../games/playRoute";
import { ARCADE } from "../games/registry";
import { haptic } from "../lib/haptics";
import { sfx } from "../lib/sound";

const TABS = {
  // Each tab wears its own colour when open.
  index: { icon: "home", label: "Home", color: "#FF4FA0" },
  games: { icon: "game-controller", label: "Games", color: "#2F6FF0" },
  "dress-up": { icon: "shirt", label: "Dress up", color: "#8A4DF0" },
};

const BAR_H = 64;
const GAP = 12;
const MUTED = "#B9B0D0"; // soft lilac grey
const CANDY = ["#FF8CC6", "#C9A8FF", "#8FCBFF"]; // the cotton candy backdrop
const SURFACE = "#FFFFFF";
// Every tab-bar motion uses one smooth ease-in-out: no springs, no overshoot.
const EASE = Easing.inOut(Easing.cubic);
const FADE = { duration: 200, easing: EASE };

/** Soft, raised surface shared by the pill and the round button. */
const surface = {
  backgroundColor: SURFACE,
  // A faint outline and a deep shadow lift the bar off any gradient behind it.
  borderWidth: 1,
  borderColor: "rgba(138,92,255,0.16)",
  shadowColor: "#6A3FD6",
  shadowOpacity: 0.26,
  shadowRadius: 24,
  shadowOffset: { width: 0, height: 12 },
  elevation: 14,
};

/** One icon tab: the grey icon fades into a dark one when its screen is open. */
function Tab({ name, focused, onPress }) {
  // One calm colour fade, timed with the screens' crossfade; no squeeze or pulse.
  const on = useSharedValue(focused ? 1 : 0);
  useEffect(() => {
    on.set(withTiming(focused ? 1 : 0, FADE));
  }, [focused, on]);
  const darkStyle = useAnimatedStyle(() => ({ opacity: on.value }));
  const greyStyle = useAnimatedStyle(() => ({ opacity: 1 - on.value }));
  const t = TABS[name];
  if (!t) return null;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityLabel={t.label}
      accessibilityState={{ selected: focused }}
      hitSlop={6}
      style={{ flex: 1, height: BAR_H, alignItems: "center", justifyContent: "center" }}
    >
      {/* Icon only: the open tab shows by its colour (the label is still read out by screen readers). */}
      <View style={{ width: 64, height: 44, alignItems: "center", justifyContent: "center" }}>
        <Animated.View style={[{ position: "absolute" }, greyStyle]}>
          <Ionicons name={t.icon} size={27} color={MUTED} />
        </Animated.View>
        <Animated.View style={[{ position: "absolute" }, darkStyle]}>
          <Ionicons name={t.icon} size={27} color={t.color} />
        </Animated.View>
      </View>
    </Pressable>
  );
}

/** The round button beside the bar: jumps into a random game. */
function PlayButton() {
  const scale = useSharedValue(1);
  const spin = useSharedValue(0);
  const style = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }, { rotate: `${spin.value}deg` }],
  }));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Quick play a random game"
      onPressIn={() => scale.set(withTiming(0.9, { duration: 120, easing: EASE }))}
      onPressOut={() => scale.set(withTiming(1, { duration: 180, easing: EASE }))}
      onPress={() => {
        haptic.medium();
        sfx("whoosh");
        spin.set(withTiming(spin.get() + 180, { duration: 420, easing: EASE }));
        const game = ARCADE[Math.floor(Math.random() * ARCADE.length)];
        setTimeout(() => router.push(playRoute(game)), 240);
      }}
    >
      <View
        style={[
          surface,
          {
            width: BAR_H,
            height: BAR_H,
            borderRadius: BAR_H / 2,
            overflow: "hidden",
            borderWidth: 3,
            borderColor: "#FFFFFF",
          },
        ]}
      >
        <LinearGradient
          colors={CANDY}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
        >
          <Animated.View style={style}>
            <Ionicons name="shuffle" size={28} color="#FFFFFF" />
          </Animated.View>
        </LinearGradient>
      </View>
    </Pressable>
  );
}

/**
 * Floating tab bar: a white pill of four icon tabs, with a round cotton-candy
 * Play button beside it. The open tab's icon and dot take its screen's colour;
 * the others stay lilac grey.
 */
export default function TabBar({ state, emitter, navigateToTab }) {
  const insets = useSafeAreaInsets();

  const go = (route, index) => {
    // Expo Router 58 hands custom tab bars an `emitter` and `navigateToTab`
    // (not a `navigation` object), mirroring its built-in BottomTabBar.
    const event = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
    if (state.index !== index && !event.defaultPrevented) {
      haptic.select();
      sfx("select");
      navigateToTab(route.key);
    }
  };

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: "absolute",
        left: 20,
        right: 20,
        bottom: Math.max(insets.bottom, 10) + 8,
        flexDirection: "row",
        alignItems: "center",
        gap: GAP,
      }}
    >
      <View
        style={[
          surface,
          {
            flex: 1,
            height: BAR_H,
            borderRadius: BAR_H / 2,
            flexDirection: "row",
            paddingHorizontal: 10,
          },
        ]}
      >
        {state.routes.map((route, i) => (
          <Tab
            key={route.key}
            name={route.name}
            focused={state.index === i}
            onPress={() => go(route, i)}
          />
        ))}
      </View>
      <PlayButton />
    </View>
  );
}
