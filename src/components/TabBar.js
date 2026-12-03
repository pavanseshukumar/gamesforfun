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

import { MASCOTS } from "../games/buddies";
import { playRoute } from "../games/playRoute";
import { ARCADE } from "../games/registry";
import { haptic } from "../lib/haptics";
import { sfx } from "../lib/sound";
import { useGameStore } from "../store/useGameStore";
import { auraColour } from "./onboarding/BuddyField";

const TABS = {
  index: { icon: "home", label: "Home" },
  games: { icon: "game-controller", label: "Games" },
  "dress-up": { icon: "shirt", label: "Dress up" },
};

const BAR_H = 64;
const GAP = 12;
const MUTED = "rgba(255,255,255,0.42)"; // closed tabs: soft white on the glass
// Every tab-bar motion uses one smooth ease-in-out: no springs, no overshoot.
const EASE = Easing.inOut(Easing.cubic);
const FADE = { duration: 200, easing: EASE };

/** Night glass, like the shell's panels: a faint rim and a deep shadow lift it. */
const surface = {
  backgroundColor: "#1B1740", // solid: content scrolling underneath must not show through
  overflow: "hidden",
  borderWidth: 1,
  borderColor: "rgba(255,255,255,0.12)",
  shadowColor: "#000000",
  shadowOpacity: 0.45,
  shadowRadius: 22,
  shadowOffset: { width: 0, height: 10 },
  elevation: 14,
};

/**
 * One icon tab: the soft white icon fades into the player's buddy colour when
 * its screen is open, with a glowing dot beneath it.
 */
function Tab({ name, focused, onPress, glow }) {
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
      {/* Icon and dot as one group, centred in the bar, so the dot sits just under the icon. */}
      <View
        style={{
          width: 64,
          height: 27,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Animated.View style={[{ position: "absolute" }, greyStyle]}>
          <Ionicons name={t.icon} size={27} color={MUTED} />
        </Animated.View>
        <Animated.View style={[{ position: "absolute" }, darkStyle]}>
          <Ionicons name={t.icon} size={27} color={glow} />
        </Animated.View>
      </View>
      <Animated.View
        style={[
          {
            marginTop: 4,
            width: 5,
            height: 5,
            borderRadius: 3,
            backgroundColor: glow,
            shadowColor: glow,
            shadowOpacity: 0.9,
            shadowRadius: 6,
            shadowOffset: { width: 0, height: 0 },
          },
          darkStyle,
        ]}
      />
    </Pressable>
  );
}

/** The round Surprise button: an orb in the player's buddy colours, into a random game. */
function PlayButton() {
  const avatar = useGameStore((s) => s.avatar);
  const m = MASCOTS[avatar] ?? MASCOTS.mochi;
  const glow = auraColour(avatar);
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
        style={{
          width: BAR_H,
          height: BAR_H,
          borderRadius: BAR_H / 2,
          shadowColor: glow,
          shadowOpacity: 0.7,
          shadowRadius: 18,
          shadowOffset: { width: 0, height: 0 },
          elevation: 14,
        }}
      >
        <View
          style={{
            flex: 1,
            borderRadius: BAR_H / 2,
            overflow: "hidden",
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.12)",
          }}
        >
          <LinearGradient
            colors={[m.light, m.base, m.dark]}
            start={{ x: 0.2, y: 0 }}
            end={{ x: 0.8, y: 1 }}
            style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
          >
            {/* a glassy shine across the top */}
            <View
              style={{
                position: "absolute",
                top: 5,
                left: 12,
                right: 12,
                height: BAR_H * 0.28,
                borderRadius: BAR_H,
                backgroundColor: "rgba(255,255,255,0.28)",
              }}
            />
            <Animated.View style={style}>
              <Ionicons
                name="dice"
                size={28}
                color="#FFFFFF"
                style={{
                  textShadowColor: "rgba(0,0,0,0.25)",
                  textShadowRadius: 4,
                  textShadowOffset: { width: 0, height: 1 },
                }}
              />
            </Animated.View>
          </LinearGradient>
        </View>
      </View>
    </Pressable>
  );
}

/**
 * Floating tab bar: a night glass pill of icon tabs, with the round Surprise orb
 * beside it in the player's buddy colours. The open tab's icon glows in the
 * buddy's colour with a dot beneath; the others stay soft white.
 */
export default function TabBar({ state, emitter, navigateToTab }) {
  const insets = useSafeAreaInsets();
  const avatar = useGameStore((s) => s.avatar);
  const glow = auraColour(avatar); // the open tab lights up in the player's buddy colour

  const go = (route, index) => {
    // Expo Router 58 hands custom tab bars an `emitter` and `navigateToTab`
    // (not a `navigation` object), mirroring its built-in BottomTabBar.
    const event = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
    if (state.index !== index && !event?.defaultPrevented) {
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
        {/* A soft night gradient and a faint shine along the top edge, like the glass panels. */}
        <LinearGradient
          pointerEvents="none"
          colors={["#272157", "#17133A"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0 }}
        />
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: 0,
            left: 24,
            right: 24,
            height: 1,
            backgroundColor: "rgba(255,255,255,0.16)",
          }}
        />
        {state.routes.map((route, i) => (
          <Tab
            key={route.key}
            name={route.name}
            focused={state.index === i}
            onPress={() => go(route, i)}
            glow={glow}
          />
        ))}
      </View>
      <PlayButton />
    </View>
  );
}
