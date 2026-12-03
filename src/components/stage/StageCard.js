import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { FadeInDown, FadeOut } from "react-native-reanimated";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";

import { getGame } from "../../games/registry";
import { DURATION as MOTION } from "../../lib/motion";
import { display, FONTS, INK } from "../../theme";
import { GLASS } from "../BuddyPage";
import { ChallengeGoal, LevelsButton } from "../Challenge";
import Mascot from "../Mascot";
import { Stand } from "../Podium";
import PressableScale from "../PressableScale";
import { stageFor } from "./stages";

/** The game's main button: a pill in its accent colours, glowing a little. */
export function AccentButton({ theme, title, icon, onPress, style }) {
  const { accent, light } = stageFor(theme);
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" style={style}>
      <View
        style={{
          borderRadius: 28,
          shadowColor: accent,
          shadowOpacity: 0.5,
          shadowRadius: 14,
          shadowOffset: { width: 0, height: 4 },
          elevation: 8,
        }}
      >
        <LinearGradient
          colors={[light ?? accent, accent]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            height: 56,
            minWidth: 210,
            paddingHorizontal: 28,
            borderRadius: 28,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {icon && <Ionicons name={icon} size={20} color={INK} style={{ marginRight: 8 }} />}
          <Text className="font-body-black text-lg text-ink">{title}</Text>
        </LinearGradient>
      </View>
    </PressableScale>
  );
}

/** The quieter button: a glass pill with white text. */
export function GlassButton({ title, onPress, style }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={style}>
      <View
        style={[
          GLASS,
          {
            height: 50,
            borderRadius: 25,
            paddingHorizontal: 24,
            alignItems: "center",
            justifyContent: "center",
          },
        ]}
      >
        <Text className="font-body-black text-base text-white">{title}</Text>
      </View>
    </Pressable>
  );
}

/**
 * The night layer behind the start, pause and result screens: the board dims
 * and the game's accent glows softly where the buddy stands. Purely visual.
 */
// `dim`: how much of the board it hides (0.86 lets the round show faintly; the
// Leave prompt uses SOLID so the game behind doesn't compete with the question).
export const SOLID = 0.97;
export function NightScrim({ theme, glowAt = "32%", dim = 0.86 }) {
  const { accent } = stageFor(theme);
  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { backgroundColor: `rgba(9,8,28,${dim})` }]}
    >
      <Svg width="100%" height="100%">
        <Defs>
          <RadialGradient
            id="night-glow"
            cx="50%"
            cy={glowAt}
            rx="70%"
            ry="34%"
            fx="50%"
            fy={glowAt}
          >
            <Stop offset="0" stopColor={accent} stopOpacity="0.4" />
            <Stop offset="0.5" stopColor={accent} stopOpacity="0.12" />
            <Stop offset="1" stopColor={accent} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#night-glow)" />
      </Svg>
    </View>
  );
}

/** A small uppercase line above a title, in the game's light accent. */
export function StageKicker({ theme, children }) {
  const { accent, light } = stageFor(theme);
  return (
    <Text
      style={{
        fontFamily: FONTS.black,
        fontSize: 12,
        letterSpacing: 1.4,
        color: light ?? accent,
        textTransform: "uppercase",
        textAlign: "center",
      }}
    >
      {children}
    </Text>
  );
}

/**
 * The game's buddy on a lit podium with the content below it, open on the
 * night (no card), like the results screen. Used by the start screen, the
 * "Leave the game?" prompt and in-game moments such as Dig Deeper's cleared
 * burrow. Put a NightScrim behind it.
 */
export function ThemedCard({ theme, mascot, mood = "cheer", outfit, children }) {
  const { accent } = stageFor(theme);
  return (
    <View style={{ width: "100%", maxWidth: 380, alignItems: "center" }}>
      <Stand size={104} colour={accent} id={`card-${theme}`}>
        <Mascot variant={mascot} size={104} mood={mood} outfit={outfit} />
      </Stand>
      <View style={{ alignSelf: "stretch", alignItems: "center", marginTop: 8 }}>{children}</View>
    </View>
  );
}

/** Body copy under a title on the night. */
export function CardText({ children }) {
  return (
    <Text className="mt-1 text-center font-body-semi text-sm leading-5 text-white/75">
      {children}
    </Text>
  );
}

/** Power-up key in a glass panel: `items` is [{ key, icon: node, text }]. */
export function CardLegend({ items }) {
  return (
    <View
      className="mt-4 w-full flex-row flex-wrap justify-center"
      style={[GLASS, { rowGap: 12, borderRadius: 24, paddingVertical: 14, paddingHorizontal: 6 }]}
    >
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
 * The start screen, over the whole game on the night layer. Render it as a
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
      <NightScrim theme={theme} />
      <Animated.View
        pointerEvents="box-none"
        entering={FadeInDown.duration(MOTION.slow)}
        style={{ width: "100%", alignItems: "center" }}
      >
        <ThemedCard theme={theme} mascot={mascot}>
          <StageKicker theme={theme}>{getGame(gameId)?.title ?? ""}</StageKicker>
          <Text style={[display(36), { color: "#FFFFFF", textAlign: "center", marginTop: 2 }]}>
            {title}
          </Text>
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
            style={{ alignSelf: "stretch", marginTop: 20 }}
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
