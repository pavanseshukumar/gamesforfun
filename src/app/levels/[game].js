import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router, useLocalSearchParams } from "expo-router";
import { ScrollView, Text, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

import { IconButton } from "../../components/Buttons";
import GradientScreen from "../../components/GradientScreen";
import LevelGrid, { totalStars } from "../../components/LevelGrid";
import LevelsHeader from "../../components/LevelsHeader";
import Mascot from "../../components/Mascot";
import PressableScale from "../../components/PressableScale";
import GameStage from "../../components/stage/GameStage";
import { StageButton } from "../../components/stage/StageHud";
import { STAGES } from "../../components/stage/stages";
import { challengesFor } from "../../games/challenges";
import { getGame } from "../../games/registry";
import { DURATION as MOTION } from "../../lib/motion";
import { useGameStore } from "../../store/useGameStore";
import { cardShadow, display, INK } from "../../theme";

const NO_PROGRESS = {};
const goBack = () => (router.canGoBack() ? router.back() : router.replace("/games"));

/**
 * Top card on a night stage: buddy, title and blurb side by side, then a
 * full-width star bar with the count at its end.
 */
function StageLevelsHeader({ game, stage, stars, max }) {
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
              <Text className="font-body-semi text-xs leading-4 text-white/70">
                Clear a level to unlock the next one.
              </Text>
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

/** The endless mode, offered above the challenge levels. */
function FreePlay({ game, best, stage }) {
  const sub =
    best != null ? `Endless · best ${best} ${game.unit}` : "Endless · set your first record";
  const play = () => router.push(game.route);
  if (stage) {
    return (
      <PressableScale onPress={play} accessibilityRole="button" accessibilityLabel="Free play">
        <View
          style={{
            borderRadius: 24,
            overflow: "hidden",
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.16)",
          }}
        >
          <LinearGradient
            colors={stage.card}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ flexDirection: "row", alignItems: "center", padding: 14 }}
          >
            <View className="h-12 w-12 items-center justify-center rounded-2xl bg-white/10">
              <Ionicons name="infinite" size={26} color={stage.accent} />
            </View>
            <View className="ml-3 flex-1">
              <Text style={[display(22), { color: "#FFFFFF" }]}>Free play</Text>
              <Text className="font-body-semi text-xs text-white/70">{sub}</Text>
            </View>
            <View
              className="h-11 w-11 items-center justify-center rounded-full"
              style={{ backgroundColor: stage.accent }}
            >
              <Ionicons name="play" size={18} color={INK} style={{ marginLeft: 2 }} />
            </View>
          </LinearGradient>
        </View>
      </PressableScale>
    );
  }
  return (
    <PressableScale onPress={play} accessibilityRole="button" accessibilityLabel="Free play">
      <View style={cardShadow} className="flex-row items-center rounded-3xl bg-white p-3.5">
        <View
          className="h-12 w-12 items-center justify-center rounded-2xl"
          style={{ backgroundColor: `${game.accent}22` }}
        >
          <Ionicons name="infinite" size={26} color={game.accent} />
        </View>
        <View className="ml-3 flex-1">
          <Text style={display(22)}>Free play</Text>
          <Text className="font-body-semi text-xs text-ink-mute">{sub}</Text>
        </View>
        <View className="h-11 w-11 items-center justify-center rounded-full bg-ink">
          <Ionicons name="play" size={18} color="#FFFFFF" style={{ marginLeft: 2 }} />
        </View>
      </View>
    </PressableScale>
  );
}

/**
 * Level select for any arcade game with challenge levels. Playing a game opens
 * this first: Free play (the endless mode) on top, then the levels.
 */
export default function ChallengeLevels() {
  const { game: gameId } = useLocalSearchParams();
  const game = getGame(gameId);
  const levels = challengesFor(gameId) ?? [];
  const progress = useGameStore((s) => s.levels?.[gameId] ?? NO_PROGRESS);
  const best = useGameStore((s) => s.best[gameId]);

  if (!game) return null;
  const stage = STAGES[game.id];

  const body = (
    <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 8, paddingBottom: 40 }}>
      {stage ? (
        <StageLevelsHeader
          game={game}
          stage={stage}
          stars={totalStars(progress)}
          max={levels.length * 3}
        />
      ) : (
        <LevelsHeader
          game={game}
          blurb="Special challenges with their own rules. Clear one to unlock the next!"
          stars={totalStars(progress)}
          max={levels.length * 3}
        />
      )}
      <Animated.View entering={FadeInDown.delay(80).duration(MOTION.slow)}>
        <FreePlay game={game} best={best} stage={stage} />
      </Animated.View>
      <Text
        className={`mb-3 mt-6 font-body-bold text-[11px] uppercase tracking-[2px] ${stage ? "text-white/55" : "text-ink-mute"}`}
      >
        Challenges
      </Text>
      <LevelGrid
        levels={levels}
        progress={progress}
        accent={stage ? stage.accent : game.accent}
        dark={!!stage}
        onPick={(i) => router.push(`/games/${game.id}?level=${i + 1}`)}
      />
    </ScrollView>
  );

  if (stage) {
    return (
      <GameStage theme={game.id} confirmExit={false}>
        <View className="flex-row items-center px-4 pb-2 pt-1">
          <StageButton icon="chevron-back" label="Back" onPress={goBack} />
          <Text style={[display(26), { color: "#FFFFFF", flex: 1, textAlign: "center" }]}>
            Levels
          </Text>
          <View style={{ width: 44 }} />
        </View>
        {body}
      </GameStage>
    );
  }

  return (
    <GradientScreen theme={game.id} edges={["top", "bottom"]}>
      <View className="flex-row items-center justify-between px-5 pb-1 pt-2">
        <IconButton icon="chevron-back" label="Back" onPress={goBack} />
        <Text style={display(30)}>Levels</Text>
        <View style={{ width: 48 }} />
      </View>
      {body}
    </GradientScreen>
  );
}
