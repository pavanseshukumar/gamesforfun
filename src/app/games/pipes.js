import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
  ZoomIn,
} from "react-native-reanimated";
import Svg, { Circle, G, Path, Rect } from "react-native-svg";

import Confetti from "../../components/Confetti";
import GameOverModal from "../../components/GameOverModal";
import LevelGrid, { Stars, totalStars } from "../../components/LevelGrid";
import GameStage from "../../components/stage/GameStage";
import { StageButton, StageHeader } from "../../components/stage/StageHud";
import { StageLevelsBar, StageLevelsHeader } from "../../components/stage/StageLevels";
import { stageFor } from "../../components/stage/stages";
import useLevelBack from "../../components/stage/useLevelBack";
import { getLevels, LEVEL_NAMES } from "../../games/pipes/levels";
import { E, flow, N, rotate, S, starsFor, W } from "../../games/pipes/logic";
import { getGame } from "../../games/registry";
import { haptic } from "../../lib/haptics";
import { settle } from "../../lib/motion";
import { sfx } from "../../lib/sound";
import { useGameStore } from "../../store/useGameStore";

const GAME = getGame("pipes");
const STAGE = stageFor(GAME.id);
// Stable fallback: a fresh {} per render would make the store selector loop forever.
const NO_PROGRESS = {};
const GAP = 4;
// Pipe metal and water.
const METAL = "#6A75A3";
const METAL_WET = "#4E78B8";
const COLLAR = "#8C97C6";
const CHANNEL = "#1B2035";
const WATER = "#3FB8FF";
const WATER_CORE = "#C8EEFF";
const FLOW_STEP_MS = 45; // water reaches each next pipe this much later

const ARM = { [N]: "M50 50 V0", [E]: "M50 50 H100", [S]: "M50 50 V100", [W]: "M50 50 H0" };
// A collar where each arm meets the tile edge, so neighbouring pipes look joined.
const COLLARS = {
  [N]: { x: 30, y: 0, width: 40, height: 9 },
  [E]: { x: 91, y: 30, width: 9, height: 40 },
  [S]: { x: 30, y: 91, width: 40, height: 9 },
  [W]: { x: 0, y: 30, width: 9, height: 40 },
};
const armsOf = (mask) => [N, E, S, W].filter((dir) => mask & dir);

/** A hollow metal pipe: body, dark channel, collars at the edges and a hub. */
function PipeBody({ mask, metal }) {
  const arms = armsOf(mask);
  const d = arms.map((dir) => ARM[dir]).join(" ");
  return (
    <G>
      <Path d={d} stroke={metal} strokeWidth={34} strokeLinecap="butt" fill="none" />
      <Circle cx={50} cy={50} r={17} fill={metal} />
      {arms.map((dir) => (
        <Rect key={dir} {...COLLARS[dir]} rx={2} fill={COLLAR} />
      ))}
      <Path d={d} stroke={CHANNEL} strokeWidth={10} strokeLinecap="butt" fill="none" />
      <Circle cx={50} cy={50} r={5} fill={CHANNEL} />
    </G>
  );
}

/** The water inside the channel: a bright stream with a lighter core. */
function WaterStream({ mask }) {
  const d = armsOf(mask)
    .map((dir) => ARM[dir])
    .join(" ");
  return (
    <G>
      <Path d={d} stroke={WATER} strokeWidth={12} strokeLinecap="butt" fill="none" />
      <Circle cx={50} cy={50} r={6} fill={WATER} />
      <Path d={d} stroke={WATER_CORE} strokeWidth={4} strokeLinecap="round" fill="none" />
    </G>
  );
}

function Tap() {
  return (
    <G>
      <Rect x={24} y={30} width={52} height={42} rx={13} fill="#3F6DFF" />
      <Rect x={30} y={34} width={40} height={10} rx={5} fill="#6E94FF" />
      <Rect x={40} y={16} width={20} height={16} rx={4} fill="#2557D6" />
      <Rect x={26} y={9} width={48} height={11} rx={5.5} fill="#FFB347" />
      <Path d="M50 54 Q42 63 50 70 Q58 63 50 54 Z" fill="#C8EEFF" />
    </G>
  );
}

function Flower({ wet }) {
  const petal = wet ? "#FF6FB1" : "#5D6585";
  return (
    <G>
      {wet && <Circle cx={50} cy={44} r={34} fill="#FF6FB1" opacity={0.18} />}
      <Path d="M50 50 L50 82" stroke={wet ? "#2BC46E" : "#4A6B58"} strokeWidth={6} />
      {[0, 72, 144, 216, 288].map((a) => (
        <Circle
          key={a}
          cx={50 + 15 * Math.cos(((a - 90) * Math.PI) / 180)}
          cy={42 + 15 * Math.sin(((a - 90) * Math.PI) / 180)}
          r={wet ? 11 : 8}
          fill={petal}
        />
      ))}
      <Circle cx={50} cy={42} r={wet ? 10 : 7} fill={wet ? "#FFD43B" : "#7A82A2"} />
    </G>
  );
}

/**
 * One board tile. Memoised and driven by a stable `onTap(index)`, so a tap
 * re-renders only the tile it turns (and the ones the water reaches), and taps
 * register on touch-down.
 */
const Tile = memo(function Tile({ index, base, turns, size, wetOrder, kind, locked, onTap }) {
  const angle = useSharedValue(turns * 90);
  const wet = useSharedValue(wetOrder >= 0 ? 1 : 0);
  const bloom = useSharedValue(1);

  useEffect(() => {
    angle.set(settle(turns * 90, 200));
  }, [turns, angle]);
  useEffect(() => {
    // Water runs outward from the tap: each pipe fills a beat after the one before.
    wet.set(
      wetOrder >= 0
        ? withDelay(
            wetOrder * FLOW_STEP_MS,
            withTiming(1, { duration: 200, easing: Easing.out(Easing.quad) }),
          )
        : withTiming(0, { duration: 160 }),
    );
  }, [wetOrder, wet]);
  useEffect(() => {
    if (kind !== "flower" || wetOrder < 0) return;
    bloom.set(0.6);
    bloom.set(withDelay(wetOrder * FLOW_STEP_MS, settle(1, 420)));
  }, [kind, wetOrder, bloom]);

  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${angle.value}deg` }] }));
  const water = useAnimatedStyle(() => ({ opacity: wet.value }));
  const bloomStyle = useAnimatedStyle(() => ({ transform: [{ scale: bloom.value }] }));
  const special = kind !== "pipe";

  return (
    <View
      onStartShouldSetResponder={() => true}
      onResponderGrant={() => onTap(index)}
      accessibilityRole="button"
      accessibilityLabel={
        kind === "tap"
          ? "Water tap"
          : kind === "flower"
            ? "Flower"
            : locked
              ? "Bolted pipe"
              : "Pipe"
      }
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.2,
        overflow: "hidden",
        backgroundColor: special
          ? "rgba(127,208,255,0.12)"
          : locked
            ? "rgba(255,255,255,0.03)"
            : "rgba(255,255,255,0.07)",
        borderWidth: 1,
        borderColor: special ? "rgba(127,208,255,0.25)" : "rgba(255,255,255,0.08)",
      }}
    >
      <Animated.View style={[{ position: "absolute", width: size, height: size }, spin]}>
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <PipeBody mask={base} metal={wetOrder >= 0 ? METAL_WET : METAL} />
        </Svg>
        <Animated.View style={[{ position: "absolute", width: size, height: size }, water]}>
          <Svg width={size} height={size} viewBox="0 0 100 100">
            <WaterStream mask={base} />
          </Svg>
        </Animated.View>
      </Animated.View>
      {(special || locked) && (
        <Animated.View
          pointerEvents="none"
          style={[{ position: "absolute", width: size, height: size }, bloomStyle]}
        >
          <Svg width={size} height={size} viewBox="0 0 100 100">
            {kind === "tap" && <Tap />}
            {kind === "flower" && <Flower wet={wetOrder >= 0} />}
            {locked &&
              [
                [13, 13],
                [87, 13],
                [13, 87],
                [87, 87],
              ].map(([x, y]) => (
                <G key={`${x}${y}`}>
                  <Circle cx={x} cy={y} r={6} fill="#C9A86A" />
                  <Path
                    d={`M${x - 3} ${y} H${x + 3}`}
                    stroke="#8A6E3A"
                    strokeWidth={1.6}
                    strokeLinecap="round"
                  />
                </G>
              ))}
          </Svg>
        </Animated.View>
      )}
    </View>
  );
});

export default function PipeFlow() {
  const levels = useMemo(() => getLevels(), []);
  const progress = useGameStore((s) => s.levels?.[GAME.id] ?? NO_PROGRESS);
  const recordLevel = useGameStore((s) => s.recordLevel);
  const recordGame = useGameStore((s) => s.recordGame);

  const [levelIdx, setLevelIdx] = useState(null); // null = level select
  const [turns, setTurns] = useState([]);
  const [taps, setTaps] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [solved, setSolved] = useState(false);
  const [result, setResult] = useState(null);
  const [area, setArea] = useState(null);
  const [paused, setPaused] = useState(false); // "Leave the game?" is open

  const level = levelIdx == null ? null : levels[levelIdx];
  const n = levelIdx == null ? 0 : levelIdx + 1;
  const hasNext = levelIdx != null && levelIdx < levels.length - 1;
  const running = level != null && !solved && taps > 0 && !paused;
  // The live turns and tap count: quick taps must each build on the last one.
  const live = useRef({ turns: [], taps: 0, solved: false });

  const masks = useMemo(
    () => (level ? level.start.map((m, i) => rotate(m, turns[i] ?? 0)) : []),
    [level, turns],
  );
  // BFS order of the water, so tiles can fill one after another.
  const wetOrder = useMemo(() => {
    if (!level) return [];
    const order = new Array(masks.length).fill(-1);
    [...flow(level.cols, level.rows, masks, level.source)].forEach((cell, k) => {
      order[cell] = k;
    });
    return order;
  }, [level, masks]);

  useEffect(() => {
    if (!running) return undefined;
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [running]);

  const startLevel = useCallback(
    (i) => {
      const fresh = new Array(levels[i].start.length).fill(0);
      live.current = { turns: fresh, taps: 0, solved: false };
      setLevelIdx(i);
      setTurns(fresh);
      setTaps(0);
      setSeconds(0);
      setSolved(false);
      setResult(null);
      sfx("go");
    },
    [levels],
  );

  const tap = (i) => {
    const cur = live.current;
    if (cur.solved || paused) return;
    if (i === level.source || i === level.flower || level.locked.has(i)) {
      haptic.select();
      return;
    }
    haptic.tap();
    sfx("flip");
    const nextTurns = cur.turns.map((t, k) => (k === i ? t + 1 : t));
    const nextTaps = cur.taps + 1;
    live.current = { ...cur, turns: nextTurns, taps: nextTaps };
    setTurns(nextTurns);
    setTaps(nextTaps);

    const nextMasks = level.start.map((m, k) => rotate(m, nextTurns[k]));
    const wetCells = flow(level.cols, level.rows, nextMasks, level.source);
    if (!wetCells.has(level.flower)) return;

    live.current.solved = true;
    setSolved(true);
    haptic.success();
    // Let the water reach the flower before the fanfare.
    setTimeout(() => sfx("solved"), Math.min(900, wetCells.size * FLOW_STEP_MS));
    const stars = starsFor(nextTaps, level.par);
    const score = Math.max(1, 1000 * stars - nextTaps * 5 - seconds);
    const { prevStars } = recordLevel(GAME.id, n, stars, score);
    const total = totalStars(useGameStore.getState().levels[GAME.id]);
    const gained = Math.max(0, stars - prevStars);
    const outcome = recordGame(GAME.id, total, { xp: 10 + gained * 12 });
    setTimeout(
      () =>
        setResult({
          stars,
          isNewBest: stars > prevStars,
          xpGained: outcome.xpGained,
          levelUp: outcome.levelUp,
        }),
      1500,
    );
  };
  // Tiles get one stable callback; it always runs the latest `tap`.
  const tapRef = useRef(tap);
  useEffect(() => {
    tapRef.current = tap;
  });
  const onTap = useCallback((i) => tapRef.current(i), []);

  // Back inside a level returns to the picker, asking first once you've turned a pipe.
  const levelBack = useLevelBack({
    theme: GAME.id,
    inLevel: level != null,
    inProgress: level != null && taps > 0 && !solved,
    onLeave: () => setLevelIdx(null),
    onPause: setPaused,
  });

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
            blurb="Tap pipes to turn them and lead the water from the tap to the flower."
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

  const mm = Math.floor(seconds / 60);
  const ss = String(seconds % 60).padStart(2, "0");
  const tile = area
    ? Math.floor(
        Math.min(
          (area.w - 16 - GAP * (level.cols - 1)) / level.cols,
          (area.h - 16 - GAP * (level.rows - 1)) / level.rows,
          88,
        ),
      )
    : 0;
  const levelStars = progress[n]?.stars ?? 0;

  return (
    <GameStage theme={GAME.id} confirmExit={false}>
      {levelBack.prompt}
      <StageHeader
        onBack={levelBack.onBack}
        title={`Level ${n} · taps`}
        value={taps}
        best={levelStars ? "★".repeat(levelStars) : undefined}
      />

      <View className="mt-2 flex-row items-center justify-between px-4">
        <View className="flex-1">
          <Text className="font-body-black text-sm text-white">{level.name}</Text>
          <Text className="font-body-bold text-xs text-white/60">
            Par {level.par} taps{taps > level.par ? " · over par" : ""}
          </Text>
        </View>
        <View className="flex-row items-center rounded-full bg-white/10 px-3 py-1.5">
          <Ionicons name="time" size={14} color="rgba(255,255,255,0.7)" />
          <Text className="ml-1 font-body-black text-xs text-white">
            {mm}:{ss}
          </Text>
        </View>
      </View>
      {level.locked.size > 0 && (
        <View className="mt-2 flex-row items-center self-center rounded-full bg-white/10 px-3 py-1">
          <Ionicons name="construct" size={12} color="#C9A86A" />
          <Text className="ml-1.5 font-body-bold text-xs text-white/80">
            Bolted pipes are already right
          </Text>
        </View>
      )}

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
                padding: 8,
                borderRadius: 22,
                backgroundColor: "rgba(4,8,20,0.45)",
                borderWidth: 1.5,
                borderColor: "rgba(127,208,255,0.18)",
                // padding (2×8) plus the frame border (2×1.5), or the last column wraps
                width: tile * level.cols + GAP * (level.cols - 1) + 19,
                flexDirection: "row",
                flexWrap: "wrap",
                gap: GAP,
              }}
            >
              {level.start.map((base, i) => (
                <Tile
                  key={i}
                  index={i}
                  base={base}
                  turns={turns[i] ?? 0}
                  size={tile}
                  wetOrder={wetOrder[i]}
                  kind={i === level.source ? "tap" : i === level.flower ? "flower" : "pipe"}
                  locked={level.locked.has(i)}
                  onTap={onTap}
                />
              ))}
            </View>
          </Animated.View>
        )}
        {solved && <Confetti />}
      </View>

      <View className="flex-row items-center justify-center gap-4 pb-4">
        <StageButton icon="grid-outline" label="All levels" onPress={() => setLevelIdx(null)} />
        <StageButton icon="refresh" label="Restart level" onPress={() => startLevel(levelIdx)} />
      </View>

      {result && (
        <GameOverModal
          title="The flower is watered!"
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
                {taps} taps (par {level.par}) · {mm}:{ss}
              </Text>
            </View>
          }
        />
      )}
    </GameStage>
  );
}
