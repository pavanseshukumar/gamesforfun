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
import { degrees, isSolved, toggle } from "../../games/bridges/logic";
import { getGame } from "../../games/registry";
import { fmtTime, scoreForTime, starsForTime } from "../../games/timeStars";
import { haptic } from "../../lib/haptics";
import { sfx } from "../../lib/sound";
import { cardShadow, display } from "../../theme";

const GAME = getGame("bridges");
const BUDDIES = Object.keys(MASCOTS);
const PLANK = "#B5793F";
const now = () => Date.now();
const secondsSince = (t) => (now() - t) / 1000;

/** A buddy's house: their face, and the number of bridges they want. */
function Island({ island, index, cell, have, selected, shake, onTap }) {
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
      <Animated.View style={style}>
        <View
          style={[
            cardShadow,
            {
              width: size,
              height: size,
              borderRadius: size,
              backgroundColor: done ? "#E3F9EA" : "#FFFFFF",
              borderWidth: 3,
              borderColor: selected ? "#2E7FD0" : over ? "#F0453A" : done ? "#1FB865" : "#FFFFFF",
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
      </Animated.View>
    </View>
  );
}

/** One or two planks between two houses. */
function Bridge({ a, b, count, cell }) {
  const ax = a.x * cell + cell / 2;
  const ay = a.y * cell + cell / 2;
  const bx = b.x * cell + cell / 2;
  const by = b.y * cell + cell / 2;
  const horizontal = a.y === b.y;
  const thick = Math.max(5, cell * 0.12);
  const offsets = count === 2 ? [-thick * 0.9, thick * 0.9] : [0];
  return offsets.map((o) => (
    <View
      key={o}
      pointerEvents="none"
      style={{
        position: "absolute",
        left: horizontal ? Math.min(ax, bx) : ax - thick / 2 + o,
        top: horizontal ? ay - thick / 2 + o : Math.min(ay, by),
        width: horizontal ? Math.abs(bx - ax) : thick,
        height: horizontal ? thick : Math.abs(by - ay),
        borderRadius: thick / 2,
        backgroundColor: PLANK,
        borderWidth: 1,
        borderColor: "#8A5426",
      }}
    />
  ));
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
    const next = toggle(level.islands, bridges, picked, i);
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
        blurb="Tap a house, then another in line, to build a bridge (tap again for two). Give every buddy the bridges they ask for!"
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
        <Text className="font-body-black text-sm text-ink">{level.name}</Text>
        <Text className="font-body-bold text-xs text-ink-soft">
          {picked >= 0
            ? "Now tap a house in the same row or column"
            : started
              ? "Bridges can't cross. Tap a link again for two, a third time to remove"
              : "Tap a house to start a bridge · clock starts on the first bridge"}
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
