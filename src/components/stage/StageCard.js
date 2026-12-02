import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { FadeInDown, FadeOut } from "react-native-reanimated";

import { DURATION as MOTION } from "../../lib/motion";
import { display, INK } from "../../theme";
import { ChallengeGoal, LevelsButton } from "../Challenge";
import Mascot from "../Mascot";
import PressableScale from "../PressableScale";
import { stageFor } from "./stages";

const CARD_SHADOW = {
  shadowColor: "#000000",
  shadowOpacity: 0.35,
  shadowRadius: 24,
  shadowOffset: { width: 0, height: 12 },
  elevation: 12,
};

/** The main button on a coloured card: the game's accent with ink text. */
export function AccentButton({ theme, title, icon, onPress, style }) {
  const { accent } = stageFor(theme);
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" style={style}>
      <View
        style={{
          height: 56,
          minWidth: 210,
          paddingHorizontal: 28,
          borderRadius: 28,
          backgroundColor: accent,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {icon && <Ionicons name={icon} size={20} color={INK} style={{ marginRight: 8 }} />}
        <Text className="font-body-black text-lg text-ink">{title}</Text>
      </View>
    </PressableScale>
  );
}

/** The quieter button on a coloured card: a glass pill with white text. */
export function GlassButton({ title, onPress, style }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={style}>
      <View className="h-12 items-center justify-center rounded-full bg-white/10 px-6">
        <Text className="font-body-black text-base text-white">{title}</Text>
      </View>
    </Pressable>
  );
}

/**
 * A card in the game's own colours with a buddy peeking over the top. Used for
 * the start card and the "Leave the game?" card so both match the game.
 */
export function ThemedCard({ theme, mascot, mood = "cheer", outfit, children }) {
  const stage = stageFor(theme);
  return (
    <View style={{ width: "100%", maxWidth: 340 }}>
      <View style={{ alignItems: "center", zIndex: 1, marginBottom: -34 }}>
        <Mascot variant={mascot} size={110} mood={mood} outfit={outfit} />
      </View>
      <View
        style={[
          CARD_SHADOW,
          {
            borderRadius: 30,
            overflow: "hidden",
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.16)",
          },
        ]}
      >
        <LinearGradient
          colors={stage.card}
          start={{ x: 0.2, y: 0 }}
          end={{ x: 0.8, y: 1 }}
          style={{ alignItems: "center", paddingHorizontal: 20, paddingBottom: 20, paddingTop: 42 }}
        >
          {children}
        </LinearGradient>
      </View>
    </View>
  );
}

/** Body copy on a coloured card. */
export function CardText({ children }) {
  return (
    <Text className="mt-1 text-center font-body-semi text-sm leading-5 text-white/75">
      {children}
    </Text>
  );
}

/** Power-up key on a coloured card: `items` is [{ key, icon: node, text }]. */
export function CardLegend({ items }) {
  return (
    <View className="mt-4 w-full flex-row flex-wrap justify-center" style={{ rowGap: 10 }}>
      {items.map(({ key, icon, text }) => (
        <View
          key={key}
          className="flex-row items-center"
          style={{ width: items.length > 3 ? "50%" : `${100 / items.length}%` }}
        >
          <View style={{ marginLeft: 10 }}>{icon}</View>
          <Text className="ml-2 flex-shrink font-body-bold text-[13px] text-white">{text}</Text>
        </View>
      ))}
    </View>
  );
}

/**
 * The start card, centred on the whole screen above the game. Render it as a
 * direct child of GameStage (after the play area) while the game is waiting
 * to start. Shows the level goal on levels, and the Levels button otherwise.
 */
export function StartCard({
  theme,
  gameId,
  mascot,
  title,
  challenge,
  onStart,
  startLabel = "Start",
  startIcon = "play",
  children,
}) {
  return (
    <Animated.View
      pointerEvents="box-none"
      exiting={FadeOut.duration(MOTION.base)}
      style={[
        StyleSheet.absoluteFill,
        { alignItems: "center", justifyContent: "center", padding: 24, zIndex: 20 },
      ]}
    >
      <Animated.View
        pointerEvents="box-none"
        entering={FadeInDown.duration(MOTION.slow)}
        style={{ width: "100%", alignItems: "center" }}
      >
        <ThemedCard theme={theme} mascot={mascot}>
          <Text style={[display(32), { color: "#FFFFFF", textAlign: "center" }]}>{title}</Text>
          {challenge.level ? (
            <ChallengeGoal variant="stage" level={challenge.level} n={challenge.n} />
          ) : (
            children
          )}
          <AccentButton
            theme={theme}
            title={startLabel}
            icon={startIcon}
            onPress={onStart}
            style={{ marginTop: 18 }}
          />
          {!challenge.level && (
            <LevelsButton
              variant="stage"
              gameId={gameId}
              count={challenge.count}
              onPress={challenge.openLevels}
              style={{ marginTop: 10 }}
            />
          )}
        </ThemedCard>
      </Animated.View>
    </Animated.View>
  );
}
