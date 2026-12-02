import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { Pressable, Text, View } from "react-native";
import Animated, { useAnimatedStyle } from "react-native-reanimated";

import { display } from "../../theme";
import PopNumber from "../PopNumber";

const LABEL = "font-body-bold text-[11px] uppercase tracking-[2px] text-white/55";
const WHITE = { color: "#FFFFFF" };
export const WARN = "#FF7A8A";

const goBack = () => (router.canGoBack() ? router.back() : router.replace("/games"));

/** Round, see-through button for the night stage. */
export function StageButton({ icon, label, onPress, size = 44, disabled }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      hitSlop={8}
    >
      <View
        className="items-center justify-center rounded-full bg-white/10"
        style={{ width: size, height: size, opacity: disabled ? 0.4 : 1 }}
      >
        <Ionicons name={icon} size={size * 0.5} color="#FFFFFF" />
      </View>
    </Pressable>
  );
}

/**
 * Top row of a stage screen: back, the game (or level) name over the main
 * number, and Best. Going back asks first (GameStage renders the prompt).
 */
export function StageHeader({ title, value, best, popValue = true, onBack }) {
  return (
    <View className="flex-row items-center px-4 pt-1">
      <View style={{ width: 72 }}>
        <StageButton icon="chevron-back" label="Back" onPress={onBack ?? goBack} />
      </View>
      <View className="flex-1 items-center">
        <Text className={LABEL}>{title}</Text>
        {popValue ? (
          <PopNumber value={value} style={[display(40), WHITE]} />
        ) : (
          <Text style={[display(40), WHITE]}>{value}</Text>
        )}
      </View>
      <View style={{ width: 72, alignItems: "flex-end" }}>
        <Text className={LABEL}>Best</Text>
        <Text style={[display(22), { color: "rgba(255,255,255,0.85)" }]}>{best ?? "–"}</Text>
      </View>
    </View>
  );
}

/**
 * Second row: an icon + text on the left, a thin glowing bar (`progress`, a
 * shared value 0–1) and anything on the right.
 */
export function StageBar({ icon, text, warn, progress, colors, right }) {
  const barStyle = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));
  return (
    <View className="mt-1 flex-row items-center px-4">
      <View className="flex-row items-center" style={{ width: 64 }}>
        <Ionicons name={icon} size={15} color={warn ? WARN : "rgba(255,255,255,0.7)"} />
        <Text className="ml-1 font-body-black text-sm" style={{ color: warn ? WARN : "#FFFFFF" }}>
          {text}
        </Text>
      </View>
      <View className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
        <Animated.View style={[{ height: "100%" }, barStyle]}>
          <LinearGradient
            colors={colors}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={{ flex: 1, borderRadius: 99 }}
          />
        </Animated.View>
      </View>
      <View className="flex-row items-center justify-end" style={{ width: 64 }}>
        {right}
      </View>
    </View>
  );
}
