import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router, useLocalSearchParams } from "expo-router";
import { ScrollView, Text, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

import { IconButton } from "../../components/Buttons";
import GradientScreen from "../../components/GradientScreen";
import LevelGrid, { totalStars } from "../../components/LevelGrid";
import LevelsHeader from "../../components/LevelsHeader";
import PressableScale from "../../components/PressableScale";
import GameStage from "../../components/stage/GameStage";
import { GLASS } from "../../components/BuddyPage";
import { StageLabel, StageLevelsBar, StageLevelsHeader } from "../../components/stage/StageLevels";
import { STAGES } from "../../components/stage/stages";
import { challengesFor } from "../../games/challenges";
import { getGame } from "../../games/registry";
import { DURATION as MOTION } from "../../lib/motion";
import { useGameStore } from "../../store/useGameStore";
import { cardShadow, display, INK } from "../../theme";

const NO_PROGRESS = {};
const goBack = () => (router.canGoBack() ? router.back() : router.replace("/games"));

/** The endless mode, offered above the challenge levels. */
function FreePlay({ game, best, stage }) {
  const sub =
    best != null ? `Endless · best ${best} ${game.unit}` : "Endless · set your first record";
  const play = () => router.push(game.route);
  if (stage) {
    return (
      <PressableScale onPress={play} accessibilityRole="button" accessibilityLabel="Free play">
        <View
          style={[
            GLASS,
            { borderRadius: 26, flexDirection: "row", alignItems: "center", padding: 14 },
          ]}
        >
          <View
            className="h-12 w-12 items-center justify-center rounded-2xl"
            style={{ backgroundColor: `${stage.accent}2E` }}
          >
            <Ionicons name="infinite" size={26} color={stage.light ?? stage.accent} />
          </View>
          <View className="ml-3 flex-1">
            <Text style={[display(22), { color: "#FFFFFF" }]}>Free play</Text>
            <Text className="font-body-semi text-xs text-white/60">{sub}</Text>
          </View>
          <View
            style={{
              borderRadius: 24,
              shadowColor: stage.accent,
              shadowOpacity: 0.5,
              shadowRadius: 10,
              shadowOffset: { width: 0, height: 3 },
              elevation: 6,
            }}
          >
            <LinearGradient
              colors={[stage.light ?? stage.accent, stage.accent]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                width: 48,
                height: 48,
                borderRadius: 24,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons name="play" size={20} color={INK} style={{ marginLeft: 2 }} />
            </LinearGradient>
          </View>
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
      {stage ? (
        <StageLabel>Challenges</StageLabel>
      ) : (
        <Text className="mb-3 mt-6 font-body-bold text-[11px] uppercase tracking-[2px] text-ink-mute">
          Challenges
        </Text>
      )}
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
        <StageLevelsBar onBack={goBack} />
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
