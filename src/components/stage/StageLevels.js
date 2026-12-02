import { Ionicons } from "@expo/vector-icons";
import { Text, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

import { DURATION as MOTION } from "../../lib/motion";
import { display, FONTS } from "../../theme";
import { GOLD, MUTED } from "../BuddyPage";
import Mascot from "../Mascot";
import { Stand } from "../Podium";
import { StageButton } from "./StageHud";

/** The back button above a level list (an optional small title beside it). */
export function StageLevelsBar({ onBack, title = null }) {
  return (
    <View className="flex-row items-center px-4 pb-1 pt-1">
      <StageButton icon="chevron-back" label="Back" onPress={onBack} />
      {title ? (
        <Text style={[display(22), { color: "#FFFFFF", flex: 1, textAlign: "center" }]}>
          {title}
        </Text>
      ) : (
        <View style={{ flex: 1 }} />
      )}
      <View style={{ width: 44 }} />
    </View>
  );
}

/** Small caps label above a group on a night stage (e.g. "Challenges"). */
export function StageLabel({ children }) {
  return (
    <Text
      style={{
        fontFamily: FONTS.black,
        fontSize: 12,
        letterSpacing: 1.4,
        color: "rgba(255,255,255,0.5)",
        textTransform: "uppercase",
        marginLeft: 4,
        marginTop: 26,
        marginBottom: 12,
      }}
    >
      {children}
    </Text>
  );
}

/**
 * The top of a level list, open on the stage like the start and result
 * screens: the game's buddy on a lit podium, a "Levels" kicker over the game's
 * name and blurb, then a gold bar of the stars earned so far.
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
    <Animated.View
      entering={FadeInDown.duration(MOTION.slow)}
      style={{ alignItems: "center", marginBottom: 22 }}
    >
      <Stand size={92} colour={stage.accent} id={`levels-${game.id}`}>
        <Mascot variant={game.mascot} size={92} mood="cheer" />
      </Stand>
      <Text
        style={{
          marginTop: 6,
          fontFamily: FONTS.black,
          fontSize: 12,
          letterSpacing: 1.4,
          color: stage.light ?? stage.accent,
          textTransform: "uppercase",
        }}
      >
        Levels
      </Text>
      <Text
        accessibilityRole="header"
        numberOfLines={1}
        style={[display(36), { color: "#FFFFFF", textAlign: "center" }]}
      >
        {game.title}
      </Text>
      <Text
        className="text-center font-body-semi text-sm leading-5"
        style={{ color: MUTED, paddingHorizontal: 12 }}
      >
        {blurb}
      </Text>
      <View
        className="mt-4 flex-row items-center self-stretch"
        accessible
        accessibilityLabel={`${stars} of ${max} stars`}
      >
        <View className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
          <View
            style={{
              width: `${Math.round(ratio * 100)}%`,
              height: "100%",
              borderRadius: 99,
              backgroundColor: GOLD,
            }}
          />
        </View>
        <View className="ml-3 flex-row items-center">
          <Ionicons name="star" size={15} color={GOLD} />
          <Text className="ml-1 font-body-black text-sm text-white">
            {stars}
            <Text style={{ color: "rgba(255,255,255,0.5)" }}>/{max}</Text>
          </Text>
        </View>
      </View>
    </Animated.View>
  );
}
