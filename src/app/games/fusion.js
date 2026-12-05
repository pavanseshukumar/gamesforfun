import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Platform, Text, useWindowDimensions, View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, {
  FadeInUp,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
  ZoomIn,
} from "react-native-reanimated";

import { ChallengeGoal, ChallengeResult, LevelsButton } from "../../components/Challenge";
import GameOverModal from "../../components/GameOverModal";
import Mascot from "../../components/Mascot";
import GameStage from "../../components/stage/GameStage";
import { StageBar, StageButton, StageHeader } from "../../components/stage/StageHud";
import { addRandomTile, canMove, maxTile, move, newBoard, SIZE } from "../../games/fusion/logic";
import { FUSION_DEFAULTS } from "../../games/fusion/levels";
import { getGame } from "../../games/registry";
import useChallenge from "../../games/useChallenge";
import { haptic } from "../../lib/haptics";
import { DURATION as MOTION, settle } from "../../lib/motion";
import { sfx } from "../../lib/sound";
import { useGameStore } from "../../store/useGameStore";
import { cardShadow, display, INK } from "../../theme";

const GAME = getGame("fusion");
const GAP = 10;
const SLIDE_MS = 110;
const GOAL = 2048;
const METRIC_UNITS = { moves: "moves", score: "pts", maxTile: "biggest tile" };

// [light, base, text] per value: soft creams first, then jewel tones that glow.
const TILE_COLORS = {
  2: ["#FFFFFF", "#E2F3EC", INK],
  4: ["#FFF8D6", "#FFE58A", INK],
  8: ["#FFD978", "#FFAE1A", "#FFFFFF"],
  16: ["#FFB066", "#FF7A1A", "#FFFFFF"],
  32: ["#FF9A7A", "#FF4D3D", "#FFFFFF"],
  64: ["#FF8FC0", "#F0367F", "#FFFFFF"],
  128: ["#D9A6FF", "#9B4DFF", "#FFFFFF"],
  256: ["#A8A6FF", "#5B52E0", "#FFFFFF"],
  512: ["#8FC4FF", "#2F7FE8", "#FFFFFF"],
  1024: ["#7FE8F2", "#11A9C7", "#FFFFFF"],
  2048: ["#9FF2C4", "#13B86E", "#FFFFFF"],
};
const colorsFor = (v) => TILE_COLORS[v] ?? ["#FFF1A6", "#FFB800", INK];
const RADIUS = 16;

function Tile({ tile, cell }) {
  const x = useSharedValue(tile.c * (cell + GAP));
  const y = useSharedValue(tile.r * (cell + GAP));
  const scale = useSharedValue(tile.isNew ? 0 : 1);
  const opacity = useSharedValue(1);

  useEffect(() => {
    x.set(withTiming(tile.c * (cell + GAP), { duration: SLIDE_MS }));
    y.set(withTiming(tile.r * (cell + GAP), { duration: SLIDE_MS }));
  }, [tile.r, tile.c, cell, x, y]);

  useEffect(() => {
    if (tile.isNew) scale.set(withDelay(SLIDE_MS, settle(1)));
  }, [tile.isNew, scale]);

  useEffect(() => {
    if (tile.merged) {
      scale.set(
        withDelay(SLIDE_MS * 0.6, withSequence(withTiming(1.16, { duration: 90 }), settle(1))),
      );
    }
  }, [tile.value, tile.merged, scale]);

  useEffect(() => {
    if (tile.dead) opacity.set(withDelay(SLIDE_MS, withTiming(0, { duration: 60 })));
  }, [tile.dead, opacity]);

  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateX: x.value }, { translateY: y.value }, { scale: scale.value }],
  }));

  const [light, base, fg] = colorsFor(tile.value);
  const digits = String(tile.value).length;
  const fontSize = cell * (digits <= 2 ? 0.44 : digits === 3 ? 0.36 : 0.28);
  const glows = tile.value >= 8;

  return (
    <Animated.View
      style={[
        {
          position: "absolute",
          width: cell,
          height: cell,
          zIndex: tile.dead ? 1 : 2,
          borderRadius: RADIUS,
          backgroundColor: base,
          shadowColor: glows ? base : "#000000",
          shadowOpacity: glows ? 0.6 : 0.25,
          shadowRadius: glows ? 12 : 6,
          shadowOffset: { width: 0, height: 4 },
          elevation: glows ? 8 : 4,
        },
        style,
      ]}
    >
      {/* Body with a darker lower lip, so each tile reads as a raised gem. */}
      <View style={{ flex: 1, borderRadius: RADIUS, overflow: "hidden" }}>
        <LinearGradient
          colors={[light, base]}
          start={{ x: 0.3, y: 0 }}
          end={{ x: 0.7, y: 1 }}
          style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
        >
          <View
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              height: "45%",
              backgroundColor: "rgba(255,255,255,0.18)",
            }}
          />
          <View
            style={{
              position: "absolute",
              bottom: 0,
              left: 0,
              right: 0,
              height: 4,
              backgroundColor: "rgba(0,0,0,0.12)",
            }}
          />
          <Text
            style={[
              display(fontSize),
              {
                color: fg,
                lineHeight: Math.round(fontSize * 1.25),
                textShadowColor: fg === INK ? "transparent" : "rgba(0,0,0,0.18)",
                textShadowRadius: 4,
                textShadowOffset: { width: 0, height: 1 },
              },
            ]}
          >
            {tile.value}
          </Text>
        </LinearGradient>
      </View>
    </Animated.View>
  );
}

// Remount per level so every level starts from a clean slate.
export default function FusionScreen() {
  const { level } = useLocalSearchParams();
  return <Fusion key={level ?? "endless"} />;
}

function Fusion() {
  const { width } = useWindowDimensions();
  const challenge = useChallenge(GAME.id);
  const cfg = useMemo(
    () => ({ ...FUSION_DEFAULTS, ...(challenge.level?.config ?? {}) }),
    [challenge.level],
  );
  const boardSize = Math.min(width - 32, 440);
  const cell = (boardSize - GAP * (SIZE + 1)) / SIZE;

  const best = useGameStore((s) => s.best[GAME.id]);
  const recordGame = useGameStore((s) => s.recordGame);

  const [tiles, setTiles] = useState(() => newBoard());
  const [score, setScore] = useState(0);
  const [over, setOver] = useState(null); // { isNewBest }
  const [toast, setToast] = useState(null);
  const reachedGoal = useRef(false);
  const busy = useRef(false);
  // Mirror of the board for the gesture/keyboard handlers, which can fire
  // between renders. React state drives rendering; this ref drives input.
  const game = useRef({ tiles, score, over: false, moves: 0 });
  const [moves, setMoves] = useState(0);

  const handleMove = useCallback(
    (dir) => {
      const { tiles: current, score: currentScore, over: isOver, moves: prevMoves } = game.current;
      if (isOver || busy.current) return;
      const result = move(current, dir);
      if (!result.moved) {
        haptic.select();
        return;
      }
      busy.current = true;
      setTimeout(() => {
        busy.current = false;
      }, SLIDE_MS * 0.8);

      const next = addRandomTile(result.tiles);
      const nextScore = currentScore + result.gained;
      const nextMoves = prevMoves + 1;
      const top = maxTile(next);
      const reached = cfg.goalTile > 0 && top >= cfg.goalTile;
      const outOfMoves = cfg.moveLimit > 0 && nextMoves >= cfg.moveLimit;
      const stuck = !canMove(next);
      const ends = stuck || (challenge.level != null && (reached || outOfMoves));
      game.current = { tiles: next, score: nextScore, over: ends, moves: nextMoves };
      setTiles(next);
      setScore(nextScore);
      setMoves(nextMoves);
      if (result.gained >= 128) haptic.medium();
      else if (result.gained) haptic.tap();
      sfx(result.gained >= 128 ? "star" : result.gained ? "merge" : "whoosh");

      if (challenge.level && ends) {
        // Goal levels judge moves only if the goal tile was made.
        const res = challenge.complete(
          {
            moves: reached || !cfg.goalTile ? nextMoves : Infinity,
            score: nextScore,
            maxTile: top,
          },
          { fusionTile: top },
        );
        if (reached) {
          haptic.success();
          sfx("levelup");
        }
        setTimeout(() => setOver({ ...res, challenge: true }), reached ? 700 : 500);
        return;
      }

      if (!challenge.level && !reachedGoal.current && top >= GOAL) {
        reachedGoal.current = true;
        haptic.success();
        sfx("levelup");
        setToast(`${GOAL} fused! Keep going`);
        setTimeout(() => setToast(null), 2200);
      }

      if (stuck) {
        setTimeout(() => {
          haptic.error();
          setOver(
            recordGame(GAME.id, nextScore, {
              xp: 10 + Math.floor(nextScore / 25),
              records: { fusionTile: maxTile(next) },
            }),
          );
        }, 500);
      }
    },
    [cfg, challenge, recordGame],
  );

  // Arrow keys / WASD on web, for testing on a laptop.
  useEffect(() => {
    if (Platform.OS !== "web") return undefined;
    const keys = {
      ArrowLeft: "left",
      ArrowRight: "right",
      ArrowUp: "up",
      ArrowDown: "down",
      a: "left",
      d: "right",
      w: "up",
      s: "down",
    };
    const onKey = (e) => {
      if (keys[e.key]) {
        e.preventDefault();
        handleMove(keys[e.key]);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleMove]);

  const swipe = usePanGesture({
    runOnJS: true,
    minDistance: 12,
    onDeactivate: (e) => {
      if (e.canceled) return;
      const { translationX: dx, translationY: dy, velocityX: vx, velocityY: vy } = e;
      const far = Math.max(Math.abs(dx), Math.abs(dy)) >= 24;
      const fast = Math.max(Math.abs(vx), Math.abs(vy)) >= 300;
      if (!far && !fast) return;
      if (Math.abs(dx) > Math.abs(dy)) handleMove(dx > 0 ? "right" : "left");
      else handleMove(dy > 0 ? "down" : "up");
    },
  });

  const restart = () => {
    reachedGoal.current = false;
    const board = newBoard();
    game.current = { tiles: board, score: 0, over: false, moves: 0 };
    setTiles(board);
    setScore(0);
    setMoves(0);
    setOver(null);
  };

  // The bar climbs tile by tile towards the goal (2048, or the level's goal tile).
  const top = maxTile(tiles);
  const target = cfg.goalTile || GOAL;
  const climb = useSharedValue(0);
  useEffect(() => {
    climb.set(settle(Math.min(1, Math.log2(Math.max(2, top)) / Math.log2(target)), MOTION.slow));
  }, [top, target, climb]);

  return (
    <GameStage theme={GAME.id} confirmExit={moves > 0}>
      <StageHeader
        title={challenge.level ? `Level ${challenge.n}` : GAME.title}
        value={score}
        best={challenge.level ? challenge.bestLabel : best}
      />
      <StageBar
        icon="trending-up"
        text={top}
        progress={climb}
        colors={["#B4F5D8", "#2BD69B"]}
        right={
          <View className="flex-row items-center">
            <Ionicons name="footsteps" size={13} color="rgba(255,255,255,0.7)" />
            <Text className="ml-1 font-body-black text-sm text-white">
              {moves}
              {cfg.moveLimit ? <Text className="text-white/50">/{cfg.moveLimit}</Text> : null}
            </Text>
          </View>
        }
      />

      <GestureDetector gesture={swipe}>
        <View className="flex-1 items-center justify-center">
          <Animated.View entering={ZoomIn.duration(MOTION.slow)}>
            {/* Glass tray */}
            <View
              style={{
                width: boardSize,
                height: boardSize,
                padding: GAP,
                borderRadius: 28,
                backgroundColor: "rgba(255,255,255,0.07)",
                borderWidth: 1.5,
                borderColor: "rgba(255,255,255,0.14)",
              }}
            >
              {Array.from({ length: SIZE * SIZE }, (_, i) => (
                <View
                  key={i}
                  style={{
                    position: "absolute",
                    left: GAP + (i % SIZE) * (cell + GAP),
                    top: GAP + Math.floor(i / SIZE) * (cell + GAP),
                    width: cell,
                    height: cell,
                    borderRadius: RADIUS,
                    backgroundColor: "rgba(0,0,0,0.18)",
                    borderWidth: 1,
                    borderColor: "rgba(255,255,255,0.05)",
                  }}
                />
              ))}
              <View style={{ flex: 1 }}>
                {tiles.map((t) => (
                  <Tile key={t.id} tile={t} cell={cell} />
                ))}
              </View>
            </View>
          </Animated.View>
        </View>
      </GestureDetector>

      <View className="px-4 pb-3">
        {challenge.level ? (
          <View className="items-center">
            <ChallengeGoal variant="stage" level={challenge.level} n={challenge.n} />
          </View>
        ) : (
          <View className="flex-row items-center">
            <Mascot variant={GAME.mascot} size={50} mood="happy" />
            <View className="ml-2 flex-1 rounded-2xl border border-white/15 bg-white/10 px-3.5 py-2">
              <Text className="font-body-bold text-[13px] leading-4 text-white">
                Swipe to slide all the tiles. Twins fuse into one!
              </Text>
            </View>
          </View>
        )}
        <View className="mt-2.5 flex-row items-center justify-between">
          <StageButton icon="refresh" label="Restart" onPress={restart} />
          {!challenge.level && (
            <LevelsButton
              variant="stage"
              gameId={GAME.id}
              count={challenge.count}
              onPress={challenge.openLevels}
            />
          )}
          <View style={{ width: 44 }} />
        </View>
      </View>

      {toast && (
        <Animated.View
          entering={FadeInUp.duration(MOTION.base)}
          exiting={FadeOut.duration(MOTION.base)}
          pointerEvents="none"
          style={{ position: "absolute", top: "18%", alignSelf: "center", zIndex: 40 }}
        >
          <View
            style={cardShadow}
            className="flex-row items-center rounded-full bg-[#FFD84D] px-5 py-2.5"
          >
            <Ionicons name="sparkles" size={16} color={INK} />
            <Text className="ml-1.5 font-body-black text-ink">{toast}</Text>
          </View>
        </Animated.View>
      )}

      {over?.challenge && (
        <ChallengeResult
          game={GAME}
          challenge={challenge}
          result={over}
          unit={METRIC_UNITS[challenge.level.metric]}
        />
      )}
      {over && !over.challenge && (
        <GameOverModal
          title="No moves left"
          game={GAME}
          score={score}
          best={best}
          result={over}
          onPlayAgain={restart}
          extra={
            <Text className="mt-2 font-body-semi text-sm text-ink-mute">
              Biggest tile: {maxTile(tiles)}
            </Text>
          }
        />
      )}
    </GameStage>
  );
}
