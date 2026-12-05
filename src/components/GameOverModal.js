import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { Children, cloneElement, isValidElement, useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn, FadeInDown, FadeOut } from "react-native-reanimated";

import { challengesFor } from "../games/challenges";
import { sfx, sfxLater } from "../lib/sound";
import { display, FONTS, INK } from "../theme";
import { GLASS, GOLD, MUTED } from "./BuddyPage";
import Confetti from "./Confetti";
import { useRoundOver } from "./ExitConfirm";
import Mascot from "./Mascot";
import { Stand } from "./Podium";
import PressableScale from "./PressableScale";
import { NightScrim, SOLID } from "./stage/NightScrim";
import { stageFor } from "./stage/stages";

const BUDDY = 112;

/** Three big stars for a level result: earned ones gold, the rest faint. */
function BigStars({ count }) {
  return (
    <View
      style={{ flexDirection: "row", gap: 6 }}
      accessible
      accessibilityLabel={`${count} of 3 stars`}
    >
      {[0, 1, 2].map((i) => (
        <Animated.View key={i} entering={FadeInDown.duration(320).delay(260 + i * 120)}>
          <Ionicons
            name="star"
            size={i === 1 ? 56 : 46}
            color={i < count ? GOLD : "rgba(255,255,255,0.14)"}
            style={i === 1 ? null : { marginTop: 10 }}
          />
        </Animated.View>
      ))}
    </View>
  );
}

/** A small glass reward pill (XP earned, level up). */
function Reward({ icon, color, children }) {
  return (
    <View
      className="flex-row items-center rounded-full px-3.5 py-1.5"
      style={{
        backgroundColor: "rgba(255,255,255,0.08)",
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.12)",
      }}
    >
      <Ionicons name={icon} size={14} color={color} />
      <Text className="ml-1.5 font-body-black text-sm text-white">{children}</Text>
    </View>
  );
}

/** A game's detail line, recoloured to read on the night (plain Text or a View of Texts). */
// Every game's line comes out in the same muted white, whatever colour it set.
function onNight(extra) {
  if (!isValidElement(extra)) return extra;
  if (extra.type === Text) {
    return cloneElement(extra, { style: [extra.props.style, { color: MUTED }] });
  }
  if (extra.type === View) {
    return cloneElement(extra, {}, Children.map(extra.props.children, onNight));
  }
  return extra;
}

/**
 * The result screen shown when a round ends, in the night shell style: the
 * game's buddy on a lit podium over a dimmed board, the headline, one glass
 * panel with the score (or big stars for a level), XP and level-up pills, and
 * the game's accent button. Mount it conditionally; it animates itself in and
 * out. `result` is what useGameStore.recordGame returned; pass `stars` (0–3)
 * for level results to show stars instead of a number.
 */
export default function GameOverModal({
  title = "Game over",
  game,
  score,
  best,
  result,
  onPlayAgain,
  extra,
  stars,
  primaryLabel = "Play again",
  primaryIcon = "refresh",
  secondaryLabel,
  onSecondary,
  mood = "fail", // "success" for rounds you complete (puzzles), "fail" for game overs
}) {
  const { isNewBest, xpGained, levelUp } = result;
  const { accent, light } = stageFor(game.id);
  // Games with levels were opened from their level list, so that is where "back" goes.
  const hasLevels = challengesFor(game.id) != null;
  const backLabel = secondaryLabel ?? (hasLevels ? "All levels" : "Back to games");
  const goBack =
    onSecondary ??
    (() =>
      hasLevels
        ? router.dismissTo(`/levels/${game.id}`)
        : router.canGoBack()
          ? router.back()
          : router.replace("/games"));
  useRoundOver(); // the round is over: going back no longer asks first

  // One jingle per round: fanfare for a record, sparkle for a finish, a gentle
  // descending tune for a game over, plus a chime on level-up.
  useEffect(() => {
    sfx(isNewBest ? "win" : mood === "success" ? "star" : "gameover");
    if (levelUp) sfxLater("levelup", 1100);
  }, [isNewBest, levelUp, mood]);

  const happy = isNewBest || mood === "success";
  const glow = accent;

  return (
    <Animated.View
      entering={FadeIn.duration(250)}
      exiting={FadeOut.duration(200)}
      // `elevation`: on Android, views with a card shadow (elevation 6) draw
      // above anything without one, whatever the zIndex, so the board's cards
      // would show through the night layer. The pause prompt is a Modal and
      // doesn't need this.
      style={[StyleSheet.absoluteFill, { zIndex: 50, elevation: 50 }]}
    >
      {/* The same near-solid night as the pause screen, so the round behind
          doesn't show through; the game's colour glows behind the buddy. */}
      <NightScrim theme={game.id} glowAt="30%" dim={SOLID} />
      {isNewBest && <Confetti />}

      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24 }}>
        <View style={{ width: "100%", maxWidth: 380, alignItems: "center" }}>
          <Animated.View entering={FadeInDown.duration(380)}>
            <Stand size={BUDDY} colour={glow} id="result">
              <Mascot variant={game.mascot} size={BUDDY} mood={happy ? "cheer" : "wow"} />
            </Stand>
          </Animated.View>

          <Animated.View
            entering={FadeInDown.duration(340).delay(80)}
            style={{ alignItems: "center", marginTop: 6 }}
          >
            {isNewBest ? (
              <View
                className="flex-row items-center rounded-full px-3 py-1"
                style={{
                  backgroundColor: "rgba(255,216,77,0.16)",
                  borderWidth: 1,
                  borderColor: "rgba(255,216,77,0.4)",
                }}
              >
                <Ionicons name="trophy" size={13} color={GOLD} />
                <Text style={[styles.kicker, { color: GOLD, marginLeft: 6 }]}>New best!</Text>
              </View>
            ) : (
              <Text style={[styles.kicker, { color: light ?? accent }]}>{game.title}</Text>
            )}
            <Text
              accessibilityRole="header"
              style={[display(36), { color: "#FFFFFF", textAlign: "center", marginTop: 4 }]}
            >
              {title}
            </Text>
          </Animated.View>

          {/* One glass panel: the score (or stars), best, and the game's own detail. */}
          <Animated.View
            entering={FadeInDown.duration(340).delay(160)}
            style={[
              GLASS,
              {
                alignSelf: "stretch",
                borderRadius: 28,
                marginTop: 16,
                paddingVertical: 16,
                paddingHorizontal: 18,
                alignItems: "center",
              },
            ]}
          >
            {stars != null ? (
              <BigStars count={stars} />
            ) : (
              <>
                <Text style={[display(64), { color: "#FFFFFF" }]}>{score}</Text>
                <Text style={[styles.kicker, { color: MUTED, marginTop: -6 }]}>{game.unit}</Text>
              </>
            )}
            {best != null && !isNewBest && stars == null && (
              <View className="mt-2 flex-row items-center">
                <Ionicons name="trophy-outline" size={13} color={MUTED} />
                <Text className="ml-1 font-body-semi text-sm" style={{ color: MUTED }}>
                  Best {best} {game.unit}
                </Text>
              </View>
            )}
            {onNight(extra)}
          </Animated.View>

          {(xpGained > 0 || levelUp) && (
            <Animated.View entering={FadeInDown.duration(320).delay(320)}>
              <View className="mt-3 flex-row gap-2">
                {xpGained > 0 && (
                  <Reward icon="sparkles" color={GOLD}>
                    +{xpGained} XP
                  </Reward>
                )}
                {levelUp && (
                  <Reward icon="arrow-up-circle" color="#8BE04E">
                    Level {levelUp}!
                  </Reward>
                )}
              </View>
            </Animated.View>
          )}

          <Animated.View
            entering={FadeInDown.duration(320).delay(380)}
            style={{ alignSelf: "stretch", marginTop: 20 }}
          >
            <PressableScale onPress={onPlayAgain} accessibilityRole="button">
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
                    borderRadius: 28,
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Ionicons name={primaryIcon} size={20} color={INK} style={{ marginRight: 8 }} />
                  <Text className="font-body-black text-lg text-ink">{primaryLabel}</Text>
                </LinearGradient>
              </View>
            </PressableScale>
            <PressableScale onPress={goBack} accessibilityRole="button" style={{ marginTop: 10 }}>
              <View
                style={[
                  GLASS,
                  { height: 50, borderRadius: 25, alignItems: "center", justifyContent: "center" },
                ]}
              >
                <Text className="font-body-black text-base text-white">{backLabel}</Text>
              </View>
            </PressableScale>
          </Animated.View>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  kicker: {
    fontFamily: FONTS.black,
    fontSize: 12,
    letterSpacing: 1.4,
    textTransform: "uppercase",
  },
});
