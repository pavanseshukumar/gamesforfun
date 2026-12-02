import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  ZoomIn,
} from "react-native-reanimated";

import Confetti from "../../components/Confetti";
import GameOverModal from "../../components/GameOverModal";
import LevelGrid, { Stars, totalStars } from "../../components/LevelGrid";
import GameStage from "../../components/stage/GameStage";
import { StageBar, StageButton, StageHeader } from "../../components/stage/StageHud";
import { StageLevelsBar, StageLevelsHeader } from "../../components/stage/StageLevels";
import { stageFor } from "../../components/stage/stages";
import useLevelBack from "../../components/stage/useLevelBack";
import { getLevels, LEVEL_NAMES } from "../../games/lights/levels";
import {
  affected,
  cellCount,
  isSolved,
  litCount,
  remainingTaps,
  starsFor,
  tap as tapBoard,
} from "../../games/lights/logic";
import { getGame } from "../../games/registry";
import { haptic } from "../../lib/haptics";
import { DURATION as MOTION, settle } from "../../lib/motion";
import { sfx } from "../../lib/sound";
import { useGameStore } from "../../store/useGameStore";
import { INK } from "../../theme";

const GAME = getGame("lights");
const STAGE = stageFor(GAME.id);
// Stable fallback: a fresh {} per render would make the store selector loop forever.
const NO_PROGRESS = {};
const GAP = 8;
const FILL = { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 };

/**
 * One lamp: a dark glass bulb that glows warm amber, with a halo, when lit.
 * Memoised with a stable `onTap(index)` so a tap only redraws the lamps it
 * flips; taps register on touch-down.
 */
const Lamp = memo(function Lamp({ index, lit, size, delay, hinted, onTap }) {
  const glow = useSharedValue(lit ? 1 : 0);
  const pop = useSharedValue(1);
  const ring = useSharedValue(0);
  const wasLit = useRef(lit);

  useEffect(() => {
    // Only lamps that actually flipped animate.
    if (wasLit.current === lit) return;
    wasLit.current = lit;
    glow.set(withDelay(delay, withTiming(lit ? 1 : 0, { duration: 180 })));
    pop.set(withDelay(delay, withSequence(withTiming(0.9, { duration: 70 }), settle(1))));
  }, [lit, delay, glow, pop]);
  useEffect(() => {
    ring.set(hinted ? withRepeat(withTiming(1, { duration: 650 }), -1, true) : withTiming(0));
  }, [hinted, ring]);

  const tileStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  const glowStyle = useAnimatedStyle(() => ({ opacity: glow.value }));
  const haloStyle = useAnimatedStyle(() => ({ opacity: glow.value * 0.2 }));
  const ringStyle = useAnimatedStyle(() => ({ opacity: ring.value }));
  const r = size * 0.28;

  return (
    <View
      onStartShouldSetResponder={() => true}
      onResponderGrant={() => onTap(index)}
      accessibilityRole="button"
      accessibilityLabel={`Lamp ${index + 1}, ${lit ? "on" : "off"}`}
      style={{ width: size, height: size }}
    >
      {/* halo spilling past the tile when lit */}
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: "absolute",
            left: -size * 0.08,
            top: -size * 0.08,
            width: size * 1.16,
            height: size * 1.16,
            borderRadius: size * 0.34,
            backgroundColor: "#FFC300",
            opacity: 0,
          },
          haloStyle,
        ]}
      />
      <Animated.View style={[{ width: size, height: size }, tileStyle]}>
        {/* off: dark glass with a dim filament */}
        <View
          style={{
            ...FILL,
            borderRadius: r,
            backgroundColor: "rgba(255,255,255,0.06)",
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.1)",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <View
            style={{
              width: size * 0.26,
              height: size * 0.26,
              borderRadius: size,
              borderWidth: 2,
              borderColor: "rgba(255,216,77,0.25)",
            }}
          />
        </View>
        {/* on: warm amber glass with a bright core */}
        <Animated.View style={[FILL, { borderRadius: r, overflow: "hidden" }, glowStyle]}>
          <LinearGradient
            colors={["#FFF3A6", "#FFC300"]}
            start={{ x: 0.3, y: 0 }}
            end={{ x: 0.7, y: 1 }}
            style={[FILL, { alignItems: "center", justifyContent: "center" }]}
          >
            <View
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                height: "42%",
                backgroundColor: "rgba(255,255,255,0.28)",
              }}
            />
            <View
              style={{
                width: size * 0.32,
                height: size * 0.32,
                borderRadius: size,
                backgroundColor: "#FFFDF0",
                shadowColor: "#FFFFFF",
                shadowOpacity: 0.9,
                shadowRadius: 8,
                shadowOffset: { width: 0, height: 0 },
              }}
            />
          </LinearGradient>
        </Animated.View>
        <Animated.View
          pointerEvents="none"
          style={[
            {
              position: "absolute",
              left: -4,
              top: -4,
              right: -4,
              bottom: -4,
              borderRadius: r + 4,
              borderWidth: 3,
              borderColor: "#FF8FC0",
            },
            ringStyle,
          ]}
        />
      </Animated.View>
    </View>
  );
});

export default function LightItUp() {
  const levels = useMemo(() => getLevels(), []);
  const progress = useGameStore((s) => s.levels?.[GAME.id] ?? NO_PROGRESS);
  const recordLevel = useGameStore((s) => s.recordLevel);
  const recordGame = useGameStore((s) => s.recordGame);

  const [levelIdx, setLevelIdx] = useState(null); // null = level select
  const [board, setBoard] = useState([]);
  const [tapsMade, setTapsMade] = useState([]); // every tap, in order
  const [lastTap, setLastTap] = useState(-1);
  const [hint, setHint] = useState(-1);
  const [hints, setHints] = useState(0);
  const [solved, setSolved] = useState(false);
  const [result, setResult] = useState(null);
  const [area, setArea] = useState(null);
  const [paused, setPaused] = useState(false); // "Leave the game?" is open
  // The live board and taps: quick taps must each build on the last one.
  const live = useRef({ board: [], taps: [], solved: false });

  const level = levelIdx == null ? null : levels[levelIdx];
  const n = levelIdx == null ? 0 : levelIdx + 1;
  const hasNext = levelIdx != null && levelIdx < levels.length - 1;

  const startLevel = useCallback(
    (i) => {
      live.current = { board: levels[i].start, taps: [], solved: false };
      setLevelIdx(i);
      setBoard(levels[i].start);
      setTapsMade([]);
      setLastTap(-1);
      setHint(-1);
      setHints(0);
      setSolved(false);
      setResult(null);
      sfx("go");
    },
    [levels],
  );

  const press = (i) => {
    const cur = live.current;
    if (cur.solved || paused || cur.board[i] === null) return;
    const next = tapBoard(level.cols, level.rows, cur.board, i);
    const nextTaps = [...cur.taps, i];
    live.current = { ...cur, board: next, taps: nextTaps };
    haptic.tap();
    sfx("switch");
    setBoard(next);
    setTapsMade(nextTaps);
    setLastTap(i);
    if (hint === i) setHint(-1);
    if (!isSolved(next)) return;

    live.current.solved = true;
    setSolved(true);
    haptic.success();
    sfx("solved");
    const stars = starsFor(nextTaps.length, level.par, hints);
    const score = Math.max(1, 1000 * stars - nextTaps.length * 10 - hints * 100);
    const { prevStars } = recordLevel(GAME.id, n, stars, score);
    const total = totalStars(useGameStore.getState().levels[GAME.id]);
    const gained = Math.max(0, stars - prevStars);
    const outcome = recordGame(GAME.id, total, { xp: 10 + gained * 12 });
    setTimeout(
      () =>
        setResult({
          stars,
          taps: nextTaps.length,
          isNewBest: stars > prevStars,
          xpGained: outcome.xpGained,
          levelUp: outcome.levelUp,
        }),
      1400,
    );
  };
  // Lamps get one stable callback; it always runs the latest `press`.
  const pressRef = useRef(press);
  useEffect(() => {
    pressRef.current = press;
  });
  const onTap = useCallback((i) => pressRef.current(i), []);

  const showHint = () => {
    if (solved) return;
    const left = remainingTaps(level.scramble, live.current.taps);
    if (!left.length) return;
    setHint(left[0]);
    setHints((h) => h + 1);
    sfx("star");
  };

  // Back inside a level returns to the picker, asking first once you've tapped.
  const levelBack = useLevelBack({
    theme: GAME.id,
    inLevel: level != null,
    inProgress: level != null && tapsMade.length > 0 && !solved,
    onLeave: () => setLevelIdx(null),
    onPause: setPaused,
  });

  const lit = level ? litCount(board) : 0;
  const total = level ? cellCount(board) : 1;
  const litBar = useSharedValue(0);
  useEffect(() => {
    litBar.set(settle(lit / total, MOTION.slow));
  }, [lit, total, litBar]);

  if (level == null) {
    return (
      <GameStage theme={GAME.id} confirmExit={false}>
        <StageLevelsBar onBack={() => router.back()} />
        <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 8, paddingBottom: 40 }}>
          <StageLevelsHeader
            game={GAME}
            stage={STAGE}
            stars={totalStars(progress)}
            max={levels.length * 3}
            blurb="Tap a lamp to flip it and its neighbours. Light up every lamp!"
          />
          <LevelGrid
            levels={LEVEL_NAMES}
            progress={progress}
            onPick={startLevel}
            accent={STAGE.accent}
            dark
          />
        </ScrollView>
      </GameStage>
    );
  }

  const tile = area
    ? Math.floor(
        Math.min(
          (area.w - 32 - GAP * (level.cols - 1)) / level.cols,
          (area.h - 32 - GAP * (level.rows - 1)) / level.rows,
          80,
        ),
      )
    : 0;
  const flipped = lastTap >= 0 ? new Set(affected(level.cols, level.rows, board, lastTap)) : null;
  const levelStars = progress[n]?.stars ?? 0;

  return (
    <GameStage theme={GAME.id} confirmExit={false}>
      {levelBack.prompt}
      <StageHeader
        onBack={levelBack.onBack}
        title={`Level ${n} · taps`}
        value={tapsMade.length}
        best={levelStars ? "★".repeat(levelStars) : undefined}
      />
      <StageBar
        icon="bulb"
        text={`${lit}/${total}`}
        progress={litBar}
        colors={["#FFF3A6", "#FFC300"]}
        right={<Text className="font-body-bold text-xs text-white/60">par {level.par}</Text>}
      />
      <View className="mt-2 flex-row items-center justify-between px-4">
        <Text className="font-body-black text-sm text-white">{level.name}</Text>
        {hints > 0 && (
          <View className="flex-row items-center rounded-full bg-white/10 px-3 py-1">
            <Ionicons name="bulb" size={12} color="#FFD84D" />
            <Text className="ml-1 font-body-bold text-xs text-white/80">
              {hints} hint{hints > 1 ? "s" : ""} · max 2 stars
            </Text>
          </View>
        )}
      </View>

      <View
        style={{
          flex: 1,
          margin: 16,
          marginTop: 10,
          alignItems: "center",
          justifyContent: "center",
        }}
        onLayout={(e) => setArea({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      >
        {tile > 0 && (
          <Animated.View entering={ZoomIn.duration(320)} key={levelIdx}>
            <View
              style={{
                padding: 14,
                borderRadius: 26,
                backgroundColor: "rgba(4,4,20,0.45)",
                borderWidth: 1.5,
                borderColor: "rgba(255,216,77,0.16)",
                // padding (2×14) plus the frame border (2×1.5), or the last column wraps
                width: tile * level.cols + GAP * (level.cols - 1) + 31,
                flexDirection: "row",
                flexWrap: "wrap",
                gap: GAP,
              }}
            >
              {board.map((cell, i) =>
                cell === null ? (
                  <View key={i} style={{ width: tile, height: tile }} />
                ) : (
                  <Lamp
                    key={i}
                    index={i}
                    lit={cell}
                    size={tile}
                    // The tapped lamp flips first, its neighbours a beat later.
                    delay={flipped?.has(i) && i !== lastTap ? 70 : 0}
                    hinted={hint === i}
                    onTap={onTap}
                  />
                ),
              )}
            </View>
          </Animated.View>
        )}
        {solved && <Confetti />}
      </View>

      <View className="flex-row items-center justify-center gap-4 pb-4">
        <StageButton icon="grid-outline" label="All levels" onPress={() => setLevelIdx(null)} />
        <StageButton icon="refresh" label="Restart level" onPress={() => startLevel(levelIdx)} />
        <Pressable
          onPress={showHint}
          accessibilityRole="button"
          accessibilityLabel="Hint"
          hitSlop={8}
        >
          <View className="h-11 flex-row items-center rounded-full bg-[#FFD84D] px-4">
            <Ionicons name="bulb" size={18} color={INK} />
            <Text className="ml-1.5 font-body-black text-sm text-ink">Hint</Text>
          </View>
        </Pressable>
      </View>

      {result && (
        <GameOverModal
          title="Lights on!"
          game={GAME}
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
                {result.taps} taps (par {level.par})
                {hints ? ` · ${hints} hint${hints > 1 ? "s" : ""}` : ""}
              </Text>
            </View>
          }
        />
      )}
    </GameStage>
  );
}
