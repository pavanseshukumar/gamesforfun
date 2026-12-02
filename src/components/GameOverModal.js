import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { cloneElement, isValidElement, useEffect } from "react";
import { Text, View } from "react-native";
import Animated, { FadeIn, FadeInUp, FadeOut, ZoomIn } from "react-native-reanimated";

import { challengesFor } from "../games/challenges";
import { sfx, sfxLater } from "../lib/sound";
import { display } from "../theme";
import { GhostButton, PrimaryButton } from "./Buttons";
import Confetti from "./Confetti";
import { useRoundOver } from "./ExitConfirm";
import Mascot from "./Mascot";
import { AccentButton, GlassButton } from "./stage/StageCard";
import { STAGES } from "./stage/stages";

const ON_GLASS = { color: "rgba(255,255,255,0.75)" };

/**
 * Overlay shown when a round ends. Mount it conditionally; it animates itself
 * in and out. `result` is what useGameStore.recordGame returned.
 */
export default function GameOverModal({
  title = "Game over",
  game,
  score,
  best,
  result,
  onPlayAgain,
  extra,
  primaryLabel = "Play again",
  primaryIcon = "refresh",
  secondaryLabel,
  onSecondary,
  mood = "fail", // "success" for rounds you complete (puzzles), "fail" for game overs
}) {
  const { isNewBest, xpGained, levelUp } = result;
  // Redesigned (stage) games get the card in their own colours.
  const stage = STAGES[game.id];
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
  return (
    <Animated.View
      entering={FadeIn.duration(250)}
      exiting={FadeOut.duration(200)}
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: "rgba(20,20,30,0.45)",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
        zIndex: 50,
      }}
    >
      {isNewBest && <Confetti />}

      <Animated.View entering={ZoomIn} style={{ width: "100%", maxWidth: 360 }}>
        <View style={{ alignItems: "center", marginBottom: -54, zIndex: 2 }}>
          <Mascot variant={game.mascot} size={130} mood={isNewBest ? "cheer" : "wow"} />
        </View>
        {stage ? (
          <View
            style={{
              borderRadius: 36,
              overflow: "hidden",
              borderWidth: 1,
              borderColor: "rgba(255,255,255,0.16)",
              shadowColor: "#000000",
              shadowOpacity: 0.35,
              shadowRadius: 24,
              shadowOffset: { width: 0, height: 12 },
              elevation: 12,
            }}
          >
            <LinearGradient
              colors={stage.card}
              start={{ x: 0.2, y: 0 }}
              end={{ x: 0.8, y: 1 }}
              style={{
                alignItems: "center",
                paddingHorizontal: 20,
                paddingBottom: 20,
                paddingTop: 60,
              }}
            >
              <Text style={[display(34), { color: "#FFFFFF", textAlign: "center" }]}>{title}</Text>
              {isNewBest && (
                <Animated.View entering={ZoomIn.delay(250)}>
                  <View
                    className="mt-1 rounded-full px-4 py-1"
                    style={{ backgroundColor: stage.accent }}
                  >
                    <Text className="font-body-black text-xs uppercase tracking-[2px] text-ink">
                      New best!
                    </Text>
                  </View>
                </Animated.View>
              )}
              {/* Glass score panel; a game's plain detail line is recoloured to read on it. */}
              <View className="mt-3 w-full items-center rounded-3xl bg-white/10 px-4 pb-4 pt-2">
                <Text style={[display(64), { color: "#FFFFFF" }]}>{score}</Text>
                <Text className="-mt-1 font-body-bold text-sm uppercase tracking-[3px] text-white/60">
                  {game.unit}
                </Text>
                {best != null && !isNewBest && (
                  <Text className="mt-1 font-body-semi text-sm text-white/70">
                    Best: {best} {game.unit}
                  </Text>
                )}
                {isValidElement(extra) && extra.type === Text
                  ? cloneElement(extra, { style: [extra.props.style, ON_GLASS] })
                  : extra}
              </View>
              {(xpGained > 0 || levelUp) && (
                <Animated.View entering={FadeInUp.delay(350)}>
                  <View className="mt-3 flex-row gap-2">
                    {xpGained > 0 && (
                      <View className="flex-row items-center rounded-full bg-white/10 px-3.5 py-1.5">
                        <Ionicons name="star" size={13} color="#FFD84D" />
                        <Text className="ml-1 font-body-black text-sm text-white">
                          +{xpGained} XP
                        </Text>
                      </View>
                    )}
                    {levelUp && (
                      <View className="flex-row items-center rounded-full bg-white/10 px-3.5 py-1.5">
                        <Ionicons name="arrow-up-circle" size={14} color="#8BE04E" />
                        <Text className="ml-1 font-body-black text-sm text-white">
                          Level {levelUp}!
                        </Text>
                      </View>
                    )}
                  </View>
                </Animated.View>
              )}
              <AccentButton
                theme={game.id}
                title={primaryLabel}
                icon={primaryIcon}
                onPress={onPlayAgain}
                style={{ alignSelf: "stretch", marginTop: 18 }}
              />
              <GlassButton
                title={backLabel}
                onPress={goBack}
                style={{ alignSelf: "stretch", marginTop: 10 }}
              />
            </LinearGradient>
          </View>
        ) : (
          <View className="overflow-hidden rounded-[36px] bg-white">
            <LinearGradient
              colors={game.colors}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{ height: 64 }}
            />
            <View className="items-center px-6 pb-6 pt-4">
              <Text style={[display(40), { textAlign: "center" }]}>{title}</Text>

              {isNewBest && (
                <Animated.View entering={ZoomIn.delay(250)}>
                  <View className="mt-1 rounded-full bg-ink px-4 py-1">
                    <Text className="font-body-black text-xs uppercase tracking-[2px] text-sun">
                      New best!
                    </Text>
                  </View>
                </Animated.View>
              )}

              <Text style={[display(72), { marginTop: 4 }]}>{score}</Text>
              <Text className="-mt-1 font-body-bold text-sm uppercase tracking-[3px] text-ink-mute">
                {game.unit}
              </Text>
              {best != null && !isNewBest && (
                <Text className="mt-1 font-body-semi text-sm text-ink-mute">
                  Best: {best} {game.unit}
                </Text>
              )}
              {extra}

              <Animated.View entering={FadeInUp.delay(350)}>
                <View className="mt-4 flex-row gap-2">
                  {xpGained > 0 && (
                    <View className="rounded-full bg-[#FFF3C4] px-4 py-1.5">
                      <Text className="font-body-black text-sm text-ink">+{xpGained} XP</Text>
                    </View>
                  )}
                  {levelUp && (
                    <View className="rounded-full bg-[#DDF8C8] px-4 py-1.5">
                      <Text className="font-body-black text-sm text-ink">⬆ Level {levelUp}!</Text>
                    </View>
                  )}
                </View>
              </Animated.View>

              <PrimaryButton
                title={primaryLabel}
                icon={primaryIcon}
                onPress={onPlayAgain}
                style={{ alignSelf: "stretch", marginTop: 22 }}
              />
              <GhostButton
                title={backLabel}
                onPress={goBack}
                style={{ alignSelf: "stretch", marginTop: 10 }}
              />
            </View>
          </View>
        )}
      </Animated.View>
    </Animated.View>
  );
}
