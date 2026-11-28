import { LinearGradient } from "expo-linear-gradient";
import { useCallback, useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
  ZoomIn,
} from "react-native-reanimated";

import { IconButton } from "../../components/Buttons";
import Confetti from "../../components/Confetti";
import GameHeader from "../../components/GameHeader";
import GradientScreen from "../../components/GradientScreen";
import {
  LevelDoneModal,
  LevelSelectScreen,
  useLevelComplete,
  useLevelProgress,
} from "../../components/LevelPuzzle";
import Mascot, { MASCOTS } from "../../components/Mascot";
import StarTimer from "../../components/StarTimer";
import { getLevel, LEVEL_COUNT, LEVEL_NAMES } from "../../games/bridges/levels";
import { degrees, isSolved, linkable, toggle } from "../../games/bridges/logic";
import { getGame } from "../../games/registry";
import { fmtTime, scoreForTime, starsForTime } from "../../games/timeStars";
import { haptic } from "../../lib/haptics";
import { sfx } from "../../lib/sound";
import { cardShadow, display } from "../../theme";
import Svg, { Line } from "react-native-svg";

const GAME = getGame("bridges");
const BUDDIES = Object.keys(MASCOTS);
const PLANK = "#B5793F";
const now = () => Date.now();
const secondsSince = (t) => (now() - t) / 1000;

/** A buddy's house: their face, and the number of bridges they want. */
function Island({ island, index, cell, have, selected, target, dim, shake, onTap }) {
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
  return (
    <View
      style={{
        position: "absolute",
        left: island.x * cell + (cell - size) / 2,
        top: island.y * cell + (cell - size) / 2,
      }}
      onStartShouldSetResponder={() => true}
      onResponderGrant={() => onTap(index)}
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
              backgroundColor: done ? "#E3F9EA" : "#FFFFFF",
              borderWidth: selected || target ? 4 : 3,
              borderColor: selected
                ? "#2E7FD0"
                : target
                  ? "#FFB800"
                  : over
                    ? "#F0453A"
                    : done
                      ? "#1FB865"
                      : "#FFFFFF",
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
            backgroundColor: "rgba(255,255,255,0.55)",
          }}
        />,
      );
  return dots;
}

/** Dashed guides from the picked house to every house it can link to. */
function Guides({ from, targets, islands, cell, width, height }) {
  const A = islands[from];
  return (
    <Svg width={width} height={height} style={{ position: "absolute" }} pointerEvents="none">
      {targets.map((t) => {
        const B = islands[t.to];
        return (
          <Line
            key={t.to}
            x1={A.x * cell + cell / 2}
            y1={A.y * cell + cell / 2}
            x2={B.x * cell + cell / 2}
            y2={B.y * cell + cell / 2}
            stroke="#FFFFFF"
            strokeWidth={4}
            strokeDasharray="8 8"
            strokeLinecap="round"
            opacity={0.95}
          />
        );
      })}
    </Svg>
  );
}

export default function BuddyBridges() {
  const progress = useLevelProgress(GAME.id);
  const complete = useLevelComplete(GAME.id);

  const [levelIdx, setLevelIdx] = useState(null); // null = level select
  const [bridges, setBridges] = useState({});
  const [picked, setPicked] = useState(-1);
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
  const running = started && !solved;

  useEffect(() => {
    if (!running) return undefined;
    const id = setInterval(() => setSeconds(Math.floor(secondsSince(startedAt.current))), 250);
    return () => clearInterval(id);
  }, [running]);

  const startLevel = useCallback((i) => {
    setLevelIdx(i);
    setBridges({});
    setPicked(-1);
    setSeconds(0);
    setStarted(false);
    setSolved(false);
    setResult(null);
    sfx("go");
  }, []);

  const tapIsland = (i) => {
    if (solved) return;
    if (picked < 0 || picked === i) {
      setPicked(picked === i ? -1 : i);
      haptic.select();
      sfx("tap");
      return;
    }
    const next = toggle(level.islands, bridges, picked, i, level.diagonal);
    if (!next) {
      // Not in line, blocked or crossing: pick the new island instead.
      setShake({ i, n: now() });
      setPicked(i);
      haptic.error();
      sfx("wrong");
      return;
    }
    if (!started) {
      setStarted(true);
      startedAt.current = now();
    }
    setBridges(next);
    setPicked(-1);
    haptic.tap();
    sfx("slide");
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

  if (level == null) {
    return (
      <LevelSelectScreen
        game={GAME}
        blurb="Tap a house to see where it can build, then tap a glowing house to lay a bridge (tap again for two). From level 6 bridges can go diagonally too!"
        levelNames={LEVEL_NAMES}
        progress={progress}
        onPick={startLevel}
      />
    );
  }

  const cell = area
    ? Math.floor(Math.min((area.w - 24) / level.cols, (area.h - 24) / level.rows))
    : 40;
  const have = degrees(level.islands, bridges);
  // Where the picked house can build: the nearest house in each open direction.
  const targets = picked >= 0 ? linkable(level.islands, bridges, picked, level.diagonal) : [];
  const targetIds = new Set(targets.map((t) => t.to));

  return (
    <GradientScreen theme={GAME.id} edges={["top", "bottom"]}>
      <GameHeader
        title={`Level ${n}`}
        score={fmtTime(seconds)}
        scoreLabel="Time"
        popScore={false}
        best={progress[n]?.stars ? "⭐".repeat(progress[n].stars) : undefined}
      />
      <View className="mt-3 px-5">
        <StarTimer seconds={seconds} goal={level.goal} running={running} />
      </View>
      <View className="mt-2 px-5">
        <View className="flex-row items-center">
          <Text className="font-body-black text-sm text-ink">{level.name}</Text>
          <View className="ml-2 rounded-full bg-white px-2 py-0.5">
            <Text className="font-body-black text-[10px] text-ink">
              {level.diagonal ? "↔ ↕ ↗ straight + diagonal" : "↔ ↕ straight only"}
            </Text>
          </View>
        </View>
        <Text className="font-body-bold text-xs text-ink-soft">
          {picked >= 0
            ? targets.length
              ? "Tap a glowing + house to build a bridge to it"
              : "No free way from this house: tap another one"
            : started
              ? "Bridges can't cross. Tap a link again for two, a third time to remove"
              : "Tap a house to see where it can build · clock starts on the first bridge"}
        </Text>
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
                colors={["#7FD3F2", "#4FB0E6"]}
                style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
              />
              <View style={{ width: cell * level.cols, height: cell * level.rows }}>
                <GridDots cols={level.cols} rows={level.rows} cell={cell} />
                {picked >= 0 && (
                  <Guides
                    from={picked}
                    targets={targets}
                    islands={level.islands}
                    cell={cell}
                    width={cell * level.cols}
                    height={cell * level.rows}
                  />
                )}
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
                    selected={picked === i}
                    target={targetIds.has(i)}
                    dim={picked >= 0 && picked !== i && !targetIds.has(i)}
                    shake={shake?.i === i ? shake.n : null}
                    onTap={tapIsland}
                  />
                ))}
              </View>
            </View>
          </Animated.View>
        )}
        {solved && <Confetti />}
      </View>

      <View className="flex-row justify-center gap-3 pb-4">
        <IconButton icon="grid-outline" label="All levels" onPress={() => setLevelIdx(null)} />
        <IconButton icon="refresh" label="Restart level" onPress={() => startLevel(levelIdx)} />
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
    </GradientScreen>
  );
}
