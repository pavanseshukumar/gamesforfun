import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Text, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

import { DURATION as MOTION } from "../../lib/motion";
import { display } from "../../theme";
import Mascot from "../Mascot";
import { StageButton } from "./StageHud";

/** "‹  Levels" bar for a level list on a night stage. */
export function StageLevelsBar({ onBack, title = "Levels" }) {
  return (
    <View className="flex-row items-center px-4 pb-2 pt-1">
      <StageButton icon="chevron-back" label="Back" onPress={onBack} />
      <Text style={[display(26), { color: "#FFFFFF", flex: 1, textAlign: "center" }]}>{title}</Text>
      <View style={{ width: 44 }} />
    </View>
  );
}

/** Small caps label above a group on a night stage (e.g. "Challenges"). */
export function StageLabel({ children }) {
  return (
    <Text className="mb-3 mt-6 font-body-bold text-[11px] uppercase tracking-[2px] text-white/55">
      {children}
    </Text>
  );
}

/**
 * Top card on a night stage: buddy, title and blurb side by side, then a
 * full-width star bar with the count at its end.
 */
export function StageLevelsHeader({
  game,
  stage,
  stars,
  max,
  blurb = "Clear a level to unlock the next one.",
}) {
  const ratio = max ? Math.min(1, stars / max) : 0;
  return (
    <Animated.View entering={FadeInDown.duration(MOTION.slow)}>
      <View
        style={{
          borderRadius: 28,
          overflow: "hidden",
          borderWidth: 1,
          borderColor: "rgba(255,255,255,0.16)",
          marginBottom: 14,
        }}
      >
        <LinearGradient
          colors={stage.card}
          start={{ x: 0.2, y: 0 }}
          end={{ x: 0.8, y: 1 }}
          style={{ padding: 16 }}
        >
          <View className="flex-row items-center">
            <Mascot variant={game.mascot} size={64} mood="cheer" />
            <View className="ml-3 flex-1">
              <Text style={[display(26), { color: "#FFFFFF" }]} numberOfLines={1}>
                {game.title}
              </Text>
              <Text className="font-body-semi text-xs leading-4 text-white/70">{blurb}</Text>
            </View>
          </View>
          <View className="mt-3.5 flex-row items-center">
            <View className="h-2 flex-1 overflow-hidden rounded-full bg-white/15">
              <View
                style={{
                  width: `${Math.round(ratio * 100)}%`,
                  height: "100%",
                  borderRadius: 99,
                  backgroundColor: "#FFD84D",
                }}
              />
            </View>
            <View className="ml-3 flex-row items-center">
              <Ionicons name="star" size={14} color="#FFD84D" />
              <Text className="ml-1 font-body-black text-sm text-white">
                {stars}
                <Text className="text-white/50">/{max}</Text>
              </Text>
            </View>
          </View>
        </LinearGradient>
      </View>
    </Animated.View>
  );
}
