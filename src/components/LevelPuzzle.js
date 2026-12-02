/**
 * Shared pieces for level-based puzzle games: the level select screen, a hook
 * that records a cleared level (stars, best, XP) and the "level done" modal.
 * Games with a night-stage palette (stage/stages.js) get the stage look.
 */
import { router } from "expo-router";
import { useCallback } from "react";
import { ScrollView, Text, View } from "react-native";

import { useGameStore } from "../store/useGameStore";
import { display } from "../theme";
import { IconButton } from "./Buttons";
import GameOverModal from "./GameOverModal";
import GradientScreen from "./GradientScreen";
import LevelGrid, { Stars, totalStars } from "./LevelGrid";
import LevelsHeader from "./LevelsHeader";
import GameStage from "./stage/GameStage";
import { StageLevelsBar, StageLevelsHeader } from "./stage/StageLevels";
import { STAGES } from "./stage/stages";

// Stable fallback: a fresh {} per render would make the store selector loop forever.
const NO_PROGRESS = {};

/** This game's level progress: { [levelNumber]: { stars, score } }. */
export const useLevelProgress = (gameId) => useGameStore((s) => s.levels?.[gameId] ?? NO_PROGRESS);

export function LevelSelectScreen({ game, blurb, levelNames, progress, onPick }) {
  const stage = STAGES[game.id];
  if (stage) {
    return (
      <GameStage theme={game.id} confirmExit={false}>
        <StageLevelsBar onBack={() => router.back()} />
        <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 8, paddingBottom: 40 }}>
          <StageLevelsHeader
            game={game}
            stage={stage}
            stars={totalStars(progress)}
            max={levelNames.length * 3}
            blurb={blurb}
          />
          <LevelGrid
            levels={levelNames}
            progress={progress}
            onPick={onPick}
            accent={stage.accent}
            dark
          />
        </ScrollView>
      </GameStage>
    );
  }
  return (
    <GradientScreen theme={game.id} edges={["top", "bottom"]}>
      <View className="flex-row items-center justify-between px-5 pb-1 pt-2">
        <IconButton icon="chevron-back" label="Back" onPress={() => router.back()} />
        <Text style={display(30)}>Levels</Text>
        <View style={{ width: 48 }} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
        <LevelsHeader
          game={game}
          blurb={blurb}
          stars={totalStars(progress)}
          max={levelNames.length * 3}
        />
        <LevelGrid levels={levelNames} progress={progress} onPick={onPick} accent={game.accent} />
      </ScrollView>
    </GradientScreen>
  );
}

/** Records a cleared level and the game's total stars; returns what the modal shows. */
export function useLevelComplete(gameId) {
  const recordLevel = useGameStore((s) => s.recordLevel);
  const recordGame = useGameStore((s) => s.recordGame);
  return useCallback(
    (n, stars, score) => {
      const { prevStars } = recordLevel(gameId, n, stars, score);
      const total = totalStars(useGameStore.getState().levels[gameId]);
      const gained = Math.max(0, stars - prevStars);
      const outcome = recordGame(gameId, total, { xp: 10 + gained * 12 });
      return {
        stars,
        isNewBest: stars > prevStars,
        xpGained: outcome.xpGained,
        levelUp: outcome.levelUp,
      };
    },
    [gameId, recordGame, recordLevel],
  );
}

export function LevelDoneModal({ game, title, result, best, hasNext, onNext, onLevels, detail }) {
  // Stage games show this on the card's glass panel, so stars and text go light.
  const dark = STAGES[game.id] != null;
  return (
    <GameOverModal
      title={title}
      game={game}
      score={result.stars}
      best={best}
      result={result}
      mood="success"
      primaryLabel={hasNext ? "Next level" : "Play again"}
      primaryIcon={hasNext ? "arrow-forward" : "refresh"}
      onPlayAgain={onNext}
      secondaryLabel="All levels"
      onSecondary={onLevels}
      extra={
        <View className="mt-2 items-center">
          <Stars count={result.stars} size={26} dark={dark} />
          {detail ? (
            <Text
              className="mt-1 font-body-semi text-sm text-ink-mute"
              style={dark ? { color: "rgba(255,255,255,0.75)" } : null}
            >
              {detail}
            </Text>
          ) : null}
        </View>
      }
    />
  );
}
