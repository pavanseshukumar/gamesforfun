import { LinearGradient } from "expo-linear-gradient";
import { useCallback, useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import {
  GestureDetector,
  useExclusiveGestures,
  usePanGesture,
  useTapGesture,
} from "react-native-gesture-handler";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
  ZoomIn,
} from "react-native-reanimated";

import Confetti from "../../components/Confetti";
import GameStage from "../../components/stage/GameStage";
import { StageButton, StageHeader } from "../../components/stage/StageHud";
import useLevelBack from "../../components/stage/useLevelBack";
import {
  LevelDoneModal,
  LevelSelectScreen,
  useLevelComplete,
  useLevelProgress,
} from "../../components/LevelPuzzle";
import Mascot, { MASCOTS } from "../../components/Mascot";
import StarTimer from "../../components/StarTimer";
import { getLevel, LEVEL_COUNT, LEVEL_NAMES } from "../../games/bridges/levels";
import {
  addBridge,
  bridgeAt,
  degrees,
  islandAt,
  isSolved,
  linkable,
  removeBridge,
  targetFor,
} from "../../games/bridges/logic";
import { getGame } from "../../games/registry";
import { fmtTime, scoreForTime, starsForTime } from "../../games/timeStars";
import { haptic } from "../../lib/haptics";
import { sfx } from "../../lib/sound";
import { cardShadow, display } from "../../theme";
import Svg, { Line } from "react-native-svg";

const GAME = getGame("bridges");
// Houses are little sand islands on the night lagoon.
const SAND = "#FBEFD6";
const SAND_RIM = "#E8CFA0";
const BUDDIES = Object.keys(MASCOTS);
const PLANK = "#B5793F";
const now = () => Date.now();
/** Size of one grid square on screen. */
const cellFor = (area, level) =>
  area ? Math.floor(Math.min((area.w - 16) / level.cols, (area.h - 16) / level.rows)) : 40;
const secondsSince = (t) => (now() - t) / 1000;

/** A buddy's house: their face, and the number of bridges they want. */
function Island({ island, index, cell, have, selected, target, dim, shake }) {
  const shakeX = useSharedValue(0);
  useEffect(() => {
    if (!shake) return;
    const t = { duration: 45 };
    shakeX.set(
      withSequence(withTiming(-5, t), withTiming(5, t), withTiming(-3, t), withTiming(0, t)),
    );
  }, [shake, shakeX]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: shakeX.value }] }));
  const size = cell * 0.86;
  const done = have === island.n;
  const over = have > island.n;
  const badge = Math.max(18, cell * 0.36);
  // Small squares (big boards on small phones): a clear numbered circle instead of a tiny face.
  const compact = cell < 44;
  const ring = selected
    ? "#2E7FD0"
    : target
      ? "#FFB800"
      : over
        ? "#F0453A"
        : done
          ? "#1FB865"
          : "#FFFFFF";
  if (compact) {
    return (
      <View
        style={{
          position: "absolute",
          left: island.x * cell + (cell - size) / 2,
          top: island.y * cell + (cell - size) / 2,
        }}
        pointerEvents="none"
        accessibilityRole="button"
        accessibilityLabel={`Island ${index + 1}, wants ${island.n}, has ${have}`}
      >
        <Animated.View style={style}>
          <View
            style={[
              cardShadow,
              {
                width: size,
                height: size,
                borderRadius: size,
                backgroundColor: over ? "#F0453A" : done ? "#1FB865" : SAND,
                borderWidth: target || selected ? 5 : 3,
                borderColor:
                  ring === "#FFFFFF" ? MASCOTS[BUDDIES[index % BUDDIES.length]].base : ring,
                alignItems: "center",
                justifyContent: "center",
              },
            ]}
          >
            <Text style={[display(size * 0.56), { color: over || done ? "#FFFFFF" : "#1A1A2E" }]}>
              {island.n}
            </Text>
          </View>
        </Animated.View>
      </View>
    );
  }
  return (
    <View
      style={{
        position: "absolute",
        left: island.x * cell + (cell - size) / 2,
        top: island.y * cell + (cell - size) / 2,
      }}
      pointerEvents="none"
      accessibilityRole="button"
      accessibilityLabel={`Island ${index + 1}, wants ${island.n}, has ${have}`}
    >
      <Animated.View style={[style, { opacity: dim ? 0.45 : 1 }]}>
        <View
          style={[
            cardShadow,
            {
              width: size,
              height: size,
              borderRadius: size,
              backgroundColor: done ? "#E3F9EA" : SAND,
              borderWidth: selected || target ? 4 : 3,
              borderColor: selected
                ? "#2E7FD0"
                : target
                  ? "#FFB800"
                  : over
                    ? "#F0453A"
                    : done
                      ? "#1FB865"
                      : SAND_RIM,
              alignItems: "center",
              justifyContent: "flex-end",
              overflow: "hidden",
            },
          ]}
        >
          <Mascot
            variant={BUDDIES[index % BUDDIES.length]}
            size={size * 0.82}
            mood={done ? "cheer" : "happy"}
            animated={false}
          />
        </View>
        <View
          style={{
            position: "absolute",
            right: -badge * 0.25,
            top: -badge * 0.25,
            width: badge,
            height: badge,
            borderRadius: badge,
            backgroundColor: over ? "#F0453A" : done ? "#1FB865" : "#1A1A2E",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text style={[display(badge * 0.62), { color: "#FFFFFF" }]}>{island.n}</Text>
        </View>
        {target && (
          <View
            style={{
              position: "absolute",
              left: -badge * 0.25,
              bottom: -badge * 0.25,
              width: badge,
              height: badge,
              borderRadius: badge,
              backgroundColor: "#FFB800",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text style={[display(badge * 0.62), { color: "#FFFFFF" }]}>+</Text>
          </View>
        )}
      </Animated.View>
    </View>
  );
}

/** One or two planks between two houses, at any angle (straight or diagonal). */
function Bridge({ a, b, count, cell }) {
  const ax = a.x * cell + cell / 2;
  const ay = a.y * cell + cell / 2;
  const bx = b.x * cell + cell / 2;
  const by = b.y * cell + cell / 2;
  const len = Math.hypot(bx - ax, by - ay);
  const angle = Math.atan2(by - ay, bx - ax);
  // Unit vector across the bridge, for the second plank of a double.
  const nx = -(by - ay) / len;
  const ny = (bx - ax) / len;
  const thick = Math.max(5, cell * 0.12);
  const offsets = count === 2 ? [-thick * 0.9, thick * 0.9] : [0];
  return offsets.map((o) => (
    <View
      key={o}
      pointerEvents="none"
      style={{
        position: "absolute",
        left: (ax + bx) / 2 + nx * o - len / 2,
        top: (ay + by) / 2 + ny * o - thick / 2,
        width: len,
        height: thick,
        borderRadius: thick / 2,
        backgroundColor: PLANK,
        borderWidth: 1,
        borderColor: "#8A5426",
        transform: [{ rotate: `${angle}rad` }],
      }}
    />
  ));
}

/** Faint dots on every grid point, so you can see what lines up. */
function GridDots({ cols, rows, cell }) {
  const dots = [];
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++)
      dots.push(
        <View
          key={`${x},${y}`}
          pointerEvents="none"
          style={{
            position: "absolute",
            left: x * cell + cell / 2 - 3,
            top: y * cell + cell / 2 - 3,
            width: 6,
            height: 6,
            borderRadius: 3,
            backgroundColor: "rgba(255,255,255,0.22)",
          }}
        />,
      );
  return dots;
}

/** The rope that follows your finger while you swipe a bridge out. */
function Rope({ from, to, cell, width, height, aiming }) {
  return (
    <Svg width={width} height={height} style={{ position: "absolute" }} pointerEvents="none">
      <Line
        x1={from.x * cell + cell / 2}
        y1={from.y * cell + cell / 2}
        x2={to.x}
        y2={to.y}
        stroke={aiming ? "#FFB800" : "#FFFFFF"}
        strokeWidth={6}
        strokeLinecap="round"
        opacity={0.9}
      />
    </Svg>
  );
}

export default function BuddyBridges() {
  const progress = useLevelProgress(GAME.id);
  const complete = useLevelComplete(GAME.id);

  const [levelIdx, setLevelIdx] = useState(null); // null = level select
  const [bridges, setBridges] = useState({});
  const [drag, setDrag] = useState(null); // { from, x, y, aim } while swiping a bridge out
  const [shake, setShake] = useState(null);
  const [seconds, setSeconds] = useState(0);
  const [started, setStarted] = useState(false);
  const [solved, setSolved] = useState(false);
  const [result, setResult] = useState(null);
  const [area, setArea] = useState(null);
  const startedAt = useRef(0);

  const level = levelIdx == null ? null : getLevel(levelIdx);
  const n = levelIdx == null ? 0 : levelIdx + 1;
  const hasNext = levelIdx != null && levelIdx < LEVEL_COUNT - 1;
  const [paused, setPaused] = useState(false); // "Leave the game?" is open
  const pausedAt = useRef(0);
  const running = started && !solved && !paused;
  const onPause = useCallback((asking) => {
    if (asking) {
      pausedAt.current = now();
      setPaused(true);
      return;
    }
    if (pausedAt.current) startedAt.current += now() - pausedAt.current;
    pausedAt.current = 0;
    setPaused(false);
  }, []);

  useEffect(() => {
    if (!running) return undefined;
    const id = setInterval(() => setSeconds(Math.floor(secondsSince(startedAt.current))), 250);
    return () => clearInterval(id);
  }, [running]);

  const startLevel = useCallback((i) => {
    setLevelIdx(i);
    setBridges({});
    setDrag(null);
    setSeconds(0);
    setStarted(false);
    setSolved(false);
    setResult(null);
    sfx("go");
  }, []);

  const startClock = () => {
    if (started) return;
    setStarted(true);
    startedAt.current = now();
  };

  const apply = (next) => {
    setBridges(next);
    if (!isSolved(level.islands, next)) return;
    const time = Math.floor(secondsSince(startedAt.current));
    setSeconds(time);
    setSolved(true);
    haptic.success();
    sfx("solved");
    const stars = starsForTime(time, level.goal);
    const res = complete(n, stars, scoreForTime(time, level.goal));
    setTimeout(() => setResult({ ...res, time }), 1200);
  };

  // ---- the board gesture: swipe from a house to build, tap a bridge to remove ----
  const grid = (x, y) => {
    const c = cellFor(area, level);
    return { gx: x / c - 0.5, gy: y / c - 0.5 };
  };
  const down = useRef({ x: 0, y: 0, ax: 0, ay: 0, from: -1 });

  /** The house a swipe is heading for: the one under the finger, or the one it points at. */
  const aimAt = (from, x, y) => {
    const { gx, gy } = grid(x, y);
    const under = islandAt(level.islands, gx, gy);
    const reach = linkable(level.islands, bridges, from, level.diagonal).map((t) => t.to);
    if (under >= 0 && under !== from && reach.includes(under)) return under;
    const A = level.islands[from];
    return targetFor(level.islands, bridges, from, gx - A.x, gy - A.y, level.diagonal);
  };

  const pan = usePanGesture({
    runOnJS: true,
    minDistance: 6,
    // Measure from touch-down: the pan's translation only starts once it activates.
    onBegin: (e) => {
      const { gx, gy } = grid(e.x, e.y);
      down.current = {
        x: e.x,
        y: e.y,
        ax: e.absoluteX,
        ay: e.absoluteY,
        from: islandAt(level.islands, gx, gy),
      };
    },
    onActivate: () => {
      const d = down.current;
      if (solved || d.from < 0) return;
      setDrag({ from: d.from, x: d.x, y: d.y, aim: -1 });
      haptic.select();
    },
    onUpdate: (e) => {
      const d = down.current;
      if (solved || d.from < 0) return;
      const x = d.x + e.absoluteX - d.ax;
      const y = d.y + e.absoluteY - d.ay;
      const aim = aimAt(d.from, x, y);
      setDrag((prev) => {
        if (prev && prev.aim !== aim && aim >= 0) haptic.select();
        return { from: d.from, x, y, aim };
      });
    },
    onDeactivate: (e) => {
      const d = down.current;
      setDrag(null);
      if (solved || d.from < 0) return;
      const target = aimAt(d.from, d.x + e.absoluteX - d.ax, d.y + e.absoluteY - d.ay);
      if (target < 0) {
        sfx("select");
        return;
      }
      const next = addBridge(level.islands, bridges, d.from, target, level.diagonal);
      if (!next) {
        // Already two bridges there.
        setShake({ i: target, n: now() });
        haptic.error();
        sfx("wrong");
        return;
      }
      startClock();
      haptic.tap();
      sfx("slide");
      apply(next);
    },
  });

  const tap = useTapGesture({
    runOnJS: true,
    onActivate: (e) => {
      if (solved) return;
      const { gx, gy } = grid(e.x, e.y);
      const house = islandAt(level.islands, gx, gy);
      if (house >= 0) {
        // Houses are for swiping from: a little nudge says so.
        setShake({ i: house, n: now() });
        haptic.select();
        sfx("tap");
        return;
      }
      const key = bridgeAt(level.islands, bridges, gx, gy, 0.35);
      if (!key) return;
      startClock();
      haptic.tap();
      sfx("whoosh");
      apply(removeBridge(bridges, key));
    },
  });
  const gesture = useExclusiveGestures(pan, tap);

  // Back inside a level returns to the picker, asking first once you've built.
  const levelBack = useLevelBack({
    theme: GAME.id,
    inLevel: level != null,
    inProgress: level != null && started && !solved,
    onLeave: () => setLevelIdx(null),
    onPause,
  });

  if (level == null) {
    return (
      <LevelSelectScreen
        game={GAME}
        blurb="Swipe from one house to another to build a bridge (swipe again for two); tap a bridge to remove it. From level 6 bridges can go diagonally too!"
        levelNames={LEVEL_NAMES}
        progress={progress}
        onPick={startLevel}
      />
    );
  }

  const cell = cellFor(area, level);
  const have = degrees(level.islands, bridges);
  // While swiping: the houses this one can reach get a + badge.
  const targets = drag ? linkable(level.islands, bridges, drag.from, level.diagonal) : [];
  const targetIds = new Set(targets.map((t) => t.to));

  return (
    <GameStage theme={GAME.id} confirmExit={false}>
      {levelBack.prompt}
      <StageHeader
        onBack={levelBack.onBack}
        title={`Level ${n}`}
        value={fmtTime(seconds)}
        popValue={false}
        best={progress[n]?.stars ? "★".repeat(progress[n].stars) : undefined}
      />
      <View className="mt-2 px-4">
        <StarTimer seconds={seconds} goal={level.goal} running={running} dark />
      </View>
      <View className="mt-2 px-4">
        <View className="flex-row items-center">
          <Text className="font-body-black text-sm text-white">{level.name}</Text>
          <View className="ml-2 rounded-full bg-white/10 px-2 py-0.5">
            <Text className="font-body-black text-[10px] text-white/80">
              {level.diagonal ? "↔ ↕ ↗ straight + diagonal" : "↔ ↕ straight only"}
            </Text>
          </View>
        </View>
        <Text className="font-body-bold text-xs text-white/60">
          {drag
            ? targets.length
              ? "Let go on a + house to build a bridge"
              : "No free way from this house"
            : started
              ? "Swipe again for a double bridge · tap a bridge to remove it"
              : "Swipe from one house to another to build a bridge"}
        </Text>
      </View>

      <View
        style={{
          flex: 1,
          margin: 8,
          marginTop: 10,
          alignItems: "center",
          justifyContent: "center",
        }}
        onLayout={(e) => setArea({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      >
        {area && (
          <Animated.View key={levelIdx} entering={ZoomIn.duration(280)}>
            <View
              style={{
                width: cell * level.cols + 12,
                height: cell * level.rows + 12,
                borderRadius: 22,
                overflow: "hidden",
                padding: 6,
              }}
            >
              <LinearGradient
                colors={["#1F5C8C", "#0F3557"]}
                style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
              />
              <GestureDetector gesture={gesture}>
                <View
                  accessibilityLabel="Bridge board"
                  style={{ width: cell * level.cols, height: cell * level.rows }}
                >
                  <GridDots cols={level.cols} rows={level.rows} cell={cell} />
                  {Object.entries(bridges).map(([k, count]) => {
                    const [a, b] = k.split("-").map(Number);
                    return (
                      <Bridge
                        key={k}
                        a={level.islands[a]}
                        b={level.islands[b]}
                        count={count}
                        cell={cell}
                      />
                    );
                  })}
                  {level.islands.map((island, i) => (
                    <Island
                      key={i}
                      island={island}
                      index={i}
                      cell={cell}
                      have={have[i]}
                      selected={drag?.from === i}
                      target={targetIds.has(i)}
                      dim={false}
                      shake={shake?.i === i ? shake.n : null}
                    />
                  ))}
                  {drag && (
                    <Rope
                      from={level.islands[drag.from]}
                      to={{ x: drag.x, y: drag.y }}
                      aiming={drag.aim >= 0}
                      cell={cell}
                      width={cell * level.cols}
                      height={cell * level.rows}
                    />
                  )}
                </View>
              </GestureDetector>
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
        <LevelDoneModal
          game={GAME}
          title="Everyone's connected!"
          result={result}
          best={progress[n]?.stars}
          hasNext={hasNext}
          onNext={() => startLevel(hasNext ? levelIdx + 1 : levelIdx)}
          onLevels={() => setLevelIdx(null)}
          detail={`${fmtTime(result.time)} (3★ within ${fmtTime(level.goal)})`}
        />
      )}
    </GameStage>
  );
}
