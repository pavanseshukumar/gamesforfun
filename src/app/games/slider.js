import { router } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { BackHandler, ScrollView, Text, useWindowDimensions, View } from "react-native";

import Confetti from "../../components/Confetti";
import { ExitPrompt } from "../../components/ExitConfirm";
import GameOverModal from "../../components/GameOverModal";
import LevelGrid, { Stars, totalStars } from "../../components/LevelGrid";
import PuzzleArt from "../../components/PuzzleArt";
import SlidingBoard from "../../components/SlidingBoard";
import GameStage from "../../components/stage/GameStage";
import { StageButton, StageHeader } from "../../components/stage/StageHud";
import { StageLevelsBar, StageLevelsHeader } from "../../components/stage/StageLevels";
import { stageFor } from "../../components/stage/stages";
import StarTimer from "../../components/StarTimer";
import { getGame } from "../../games/registry";
import { isSolved, slide } from "../../games/sliding";
import { LEVELS } from "../../games/slider/levels";
import { fmtTime, scoreForTime, starsForTime } from "../../games/timeStars";
import { haptic } from "../../lib/haptics";
import { sfx } from "../../lib/sound";
import { useGameStore } from "../../store/useGameStore";

const GAME = getGame("slider");
const STAGE = stageFor(GAME.id);
// Stable fallback: a fresh {} per render would make the store selector loop forever.
const NO_PROGRESS = {};

export default function PictureSlider() {
  const { width } = useWindowDimensions();
  const boardSize = Math.min(width - 40, 400);
  const progress = useGameStore((s) => s.levels?.[GAME.id] ?? NO_PROGRESS);
  const recordLevel = useGameStore((s) => s.recordLevel);
  const recordGame = useGameStore((s) => s.recordGame);

  const [levelIdx, setLevelIdx] = useState(null); // null = level select
  const [board, setBoard] = useState([]);
  const [moves, setMoves] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [solved, setSolved] = useState(false);
  const [showNumbers, setShowNumbers] = useState(true);
  const [result, setResult] = useState(null);

  const level = levelIdx == null ? null : LEVELS[levelIdx];
  const n = levelIdx == null ? 0 : levelIdx + 1;
  const hasNext = levelIdx != null && levelIdx < LEVELS.length - 1;
  const [paused, setPaused] = useState(false); // "Leave the game?" is open
  const running = level != null && !solved && moves > 0 && !paused;
  const startedAt = useRef(0); // the clock starts on the first move
  const pausedAt = useRef(0);

  const onExitAsk = useCallback((asking) => {
    if (asking) {
      pausedAt.current = Date.now();
      setPaused(true);
      return;
    }
    if (pausedAt.current) startedAt.current += Date.now() - pausedAt.current;
    pausedAt.current = 0;
    setPaused(false);
  }, []);

  // Back inside a level returns to the level picker, asking first once you've
  // made a move (the clock pauses behind the question).
  const [askLeave, setAskLeave] = useState(false);
  const inProgress = level != null && moves > 0 && !solved;
  const backFromLevel = useCallback(() => {
    if (!inProgress) {
      setLevelIdx(null);
      return;
    }
    haptic.select();
    onExitAsk(true);
    setAskLeave(true);
  }, [inProgress, onExitAsk]);
  const stay = () => {
    setAskLeave(false);
    onExitAsk(false);
  };
  const leaveLevel = () => {
    setAskLeave(false);
    onExitAsk(false);
    setLevelIdx(null);
  };

  // Android's back button follows the same path while a level is open.
  useEffect(() => {
    if (level == null) return undefined;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (askLeave) {
        stay();
        return true;
      }
      backFromLevel();
      return true;
    });
    return () => sub.remove();
  });

  useEffect(() => {
    if (!running) return undefined;
    const id = setInterval(
      () => setSeconds(Math.floor((Date.now() - startedAt.current) / 1000)),
      250,
    );
    return () => clearInterval(id);
  }, [running]);

  // The live board and move count, read by taps: two quick slides must each
  // see the board the previous one left, not the last render's.
  const live = useRef({ board: [], moves: 0 });

  const startLevel = useCallback((i) => {
    live.current = { board: LEVELS[i].board, moves: 0 };
    setLevelIdx(i);
    setBoard(LEVELS[i].board);
    setMoves(0);
    setSeconds(0);
    setSolved(false);
    setResult(null);
    sfx("go");
  }, []);

  const tap = (index) => {
    const { board: current, moves: done } = live.current;
    if (solved || isSolved(current)) return;
    const next = slide(current, index);
    if (!next) {
      haptic.select();
      return;
    }
    haptic.tap();
    sfx("slide");
    if (done === 0) startedAt.current = Date.now();
    const nextMoves = done + 1;
    live.current = { board: next, moves: nextMoves };
    setBoard(next);
    setMoves(nextMoves);
    if (!isSolved(next)) return;

    setSolved(true);
    haptic.success();
    sfx("solved");
    const time = done === 0 ? 0 : Math.floor((Date.now() - startedAt.current) / 1000);
    setSeconds(time);
    const stars = starsForTime(time, level.goal);
    const score = scoreForTime(time, level.goal);
    const { prevStars } = recordLevel(GAME.id, n, stars, score);
    const total = totalStars(useGameStore.getState().levels[GAME.id]);
    const gained = Math.max(0, stars - prevStars);
    const outcome = recordGame(GAME.id, total, { xp: 10 + gained * 12 });
    setTimeout(
      () =>
        setResult({
          stars,
          score,
          isNewBest: stars > prevStars,
          xpGained: outcome.xpGained,
          levelUp: outcome.levelUp,
        }),
      1400,
    );
  };

  if (level == null) {
    return (
      <GameStage theme={GAME.id} confirmExit={false}>
        <StageLevelsBar onBack={() => router.back()} />
        <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 8, paddingBottom: 40 }}>
          <StageLevelsHeader
            game={GAME}
            stage={STAGE}
            stars={totalStars(progress)}
            max={LEVELS.length * 3}
            blurb="Slide the tiles to rebuild each picture. Beat the clock for 3 stars!"
          />
          <LevelGrid
            levels={LEVELS}
            progress={progress}
            onPick={startLevel}
            accent={STAGE.accent}
            dark
          />
        </ScrollView>
      </GameStage>
    );
  }

  const levelStars = progress[n]?.stars ?? 0;
  return (
    <GameStage theme={GAME.id} confirmExit={moves > 0 && !solved} onExitAsk={onExitAsk}>
      <ExitPrompt visible={askLeave} onStay={stay} onLeave={leaveLevel} theme={GAME.id} />
      <StageHeader
        onBack={backFromLevel}
        title={`Level ${n}`}
        value={fmtTime(seconds)}
        popValue={false}
        best={levelStars ? "★".repeat(levelStars) : undefined}
      />

      <View className="mt-2 px-4">
        <StarTimer seconds={seconds} goal={level.goal} running={running} dark />
      </View>

      <View className="mt-3 flex-row items-center justify-between px-4">
        <View className="flex-1">
          <Text className="font-body-black text-sm text-white">{level.name}</Text>
          <Text className="font-body-bold text-xs text-white/60">
            {moves === 0 ? "Clock starts on your first move" : `${moves} moves`}
            {level.pictureOnly ? " · no numbers" : ""}
          </Text>
        </View>
        <View className="flex-row items-center">
          <Text className="mr-2 font-body-bold text-xs text-white/60">Goal</Text>
          <View
            style={{
              borderRadius: 12,
              overflow: "hidden",
              borderWidth: 2,
              borderColor: "rgba(255,255,255,0.7)",
            }}
          >
            <PuzzleArt variant={level.variant} size={52} />
          </View>
        </View>
      </View>

      <View className="flex-1 items-center justify-center">
        <SlidingBoard
          key={levelIdx}
          board={board}
          variant={level.variant}
          boardSize={boardSize}
          showNumbers={showNumbers && !level.pictureOnly}
          solved={solved}
          onTap={tap}
          dark
        />
        {solved && <Confetti />}
      </View>

      <View className="flex-row items-center justify-center gap-4 pb-4">
        <StageButton icon="grid-outline" label="All levels" onPress={() => setLevelIdx(null)} />
        <StageButton icon="refresh" label="Restart level" onPress={() => startLevel(levelIdx)} />
        {!level.pictureOnly && (
          <StageButton
            icon={showNumbers ? "eye" : "eye-off"}
            label={showNumbers ? "Hide numbers" : "Show numbers"}
            onPress={() => setShowNumbers((v) => !v)}
          />
        )}
      </View>

      {result && (
        <GameOverModal
          title="Picture complete!"
          game={{ ...GAME, mascot: level.variant }}
          score={result.stars}
          best={progress[n]?.stars}
          result={result}
          mood="success"
          primaryLabel={hasNext ? "Next level" : "Play again"}
          primaryIcon={hasNext ? "arrow-forward" : "refresh"}
          onPlayAgain={() => startLevel(hasNext ? levelIdx + 1 : levelIdx)}
          secondaryLabel="All levels"
          onSecondary={() => setLevelIdx(null)}
          extra={
            <View className="mt-2 items-center">
              <Stars count={result.stars} size={26} dark />
              <Text className="mt-1 font-body-semi text-sm text-white/75">
                {fmtTime(seconds)} (3★ within {fmtTime(level.goal)}) · {moves} moves
              </Text>
            </View>
          }
        />
      )}
    </GameStage>
  );
}
