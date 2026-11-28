import { useCallback, useEffect, useState } from "react";
import { Text, View } from "react-native";
import Animated, {
  Easing,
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
import Mascot from "../../components/Mascot";
import { getGame } from "../../games/registry";
import { getLevel, LEVEL_COUNT, LEVEL_NAMES } from "../../games/sort/levels";
import { CAPACITY, canPour, isSorted, pour, starsFor } from "../../games/sort/logic";
import { haptic } from "../../lib/haptics";
import { sfx } from "../../lib/sound";
import { cardShadow } from "../../theme";

const GAME = getGame("sort");
const CANDY = [
  "#FF5FA8",
  "#FF9A3D",
  "#FFD23F",
  "#4FCB7A",
  "#4FA8F0",
  "#9C6BFF",
  "#FF5A5A",
  "#3FD1C2",
];
const GAP = 14;
const EASE = Easing.inOut(Easing.cubic);

function Candy({ colour, size }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size,
        backgroundColor: colour,
        borderWidth: 2,
        borderColor: "rgba(0,0,0,0.08)",
      }}
    >
      <View
        style={{
          position: "absolute",
          left: size * 0.18,
          top: size * 0.14,
          width: size * 0.32,
          height: size * 0.2,
          borderRadius: size,
          backgroundColor: "rgba(255,255,255,0.6)",
        }}
      />
    </View>
  );
}

/** One jar: lifts when picked, shakes on a pour that can't happen. */
function Jar({ jar, index, width, selected, done, shake, onTap }) {
  const lift = useSharedValue(0);
  const shakeX = useSharedValue(0);
  useEffect(() => {
    lift.set(withTiming(selected ? 1 : 0, { duration: 180, easing: EASE }));
  }, [selected, lift]);
  useEffect(() => {
    if (!shake) return;
    const t = { duration: 45 };
    shakeX.set(
      withSequence(withTiming(-6, t), withTiming(6, t), withTiming(-3, t), withTiming(0, t)),
    );
  }, [shake, shakeX]);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: -16 * lift.value }, { translateX: shakeX.value }],
  }));
  const candy = width * 0.74;
  const height = candy * CAPACITY + 6 * (CAPACITY - 1) + width * 0.34;
  return (
    <View
      onStartShouldSetResponder={() => true}
      onResponderGrant={() => onTap(index)}
      accessibilityRole="button"
      accessibilityLabel={`Jar ${index + 1}`}
    >
      <Animated.View style={style}>
        <View
          style={[
            selected ? cardShadow : null,
            {
              width,
              height,
              borderRadius: width * 0.4,
              borderTopLeftRadius: width * 0.18,
              borderTopRightRadius: width * 0.18,
              borderWidth: 3,
              borderColor: done ? "#1FB865" : selected ? "#B04FE0" : "rgba(255,255,255,0.95)",
              backgroundColor: "rgba(255,255,255,0.55)",
              alignItems: "center",
              justifyContent: "flex-start",
              flexDirection: "column-reverse",
              paddingBottom: width * 0.12,
              gap: 6,
            },
          ]}
        >
          {jar.map((c, k) => (
            <Animated.View key={`${k}-${c}`} entering={ZoomIn.duration(220)}>
              <Candy colour={CANDY[c]} size={candy} />
            </Animated.View>
          ))}
        </View>
        {done && (
          <Animated.View
            entering={ZoomIn.duration(260)}
            style={{ position: "absolute", top: -12, alignSelf: "center" }}
          >
            <Text style={{ fontSize: 18 }}>✨</Text>
          </Animated.View>
        )}
      </Animated.View>
    </View>
  );
}

const fullUniform = (j) => j.length === CAPACITY && j.every((c) => c === j[0]);

export default function SortTheSnacks() {
  const progress = useLevelProgress(GAME.id);
  const complete = useLevelComplete(GAME.id);

  const [levelIdx, setLevelIdx] = useState(null); // null = level select
  const [jars, setJars] = useState([]);
  const [history, setHistory] = useState([]); // earlier jar states, for undo
  const [picked, setPicked] = useState(-1);
  const [shake, setShake] = useState(null);
  const [solved, setSolved] = useState(false);
  const [result, setResult] = useState(null);
  const [area, setArea] = useState(null);

  const level = levelIdx == null ? null : getLevel(levelIdx);
  const n = levelIdx == null ? 0 : levelIdx + 1;
  const hasNext = levelIdx != null && levelIdx < LEVEL_COUNT - 1;

  const startLevel = useCallback((i) => {
    setLevelIdx(i);
    setJars(getLevel(i).jars);
    setHistory([]);
    setPicked(-1);
    setSolved(false);
    setResult(null);
    sfx("go");
  }, []);

  const tapJar = (i) => {
    if (solved) return;
    if (picked < 0) {
      if (!jars[i].length || fullUniform(jars[i])) {
        haptic.select();
        return;
      }
      setPicked(i);
      haptic.tap();
      sfx("tap");
      return;
    }
    if (picked === i) {
      setPicked(-1);
      return;
    }
    if (!canPour(jars, picked, i)) {
      // Pick the other jar instead, or shake if it can't be picked.
      if (jars[i].length && !fullUniform(jars[i])) {
        setPicked(i);
        haptic.tap();
        sfx("tap");
      } else {
        setShake({ i, n: Date.now() });
        haptic.error();
        sfx("wrong");
      }
      return;
    }
    const next = pour(jars, picked, i);
    const moves = history.length + 1;
    setHistory((h) => [...h, jars]);
    setJars(next);
    setPicked(-1);
    haptic.tap();
    sfx(fullUniform(next[i]) && !fullUniform(jars[i]) ? "star" : "slide");
    if (!isSorted(next)) return;
    setSolved(true);
    haptic.success();
    sfx("solved");
    const stars = starsFor(moves, level.par);
    const res = complete(n, stars, Math.max(1, 1000 * stars - moves * 10));
    setTimeout(() => setResult({ ...res, moves }), 1200);
  };

  const undo = () => {
    if (solved || !history.length) return;
    setJars(history[history.length - 1]);
    setHistory((h) => h.slice(0, -1));
    setPicked(-1);
    sfx("select");
  };

  if (level == null) {
    return (
      <LevelSelectScreen
        game={GAME}
        blurb="Tap a jar, then another, to pour the top candies. Sort every jar into one colour!"
        levelNames={LEVEL_NAMES}
        progress={progress}
        onPick={startLevel}
      />
    );
  }

  const perRow = jars.length <= 5 ? jars.length : Math.ceil(jars.length / 2);
  const rows = Math.ceil(jars.length / perRow);
  const byW = area ? (area.w - 40 - GAP * (perRow - 1)) / perRow : 56;
  // A jar is about 3.6 widths tall; fit the rows into the height too.
  const byH = area ? (area.h - 40 - 40 * (rows - 1)) / rows / 3.7 : 56;
  const jarW = Math.max(36, Math.min(66, byW, byH));

  return (
    <GradientScreen theme={GAME.id} edges={["top", "bottom"]}>
      <GameHeader
        title={`Level ${n}`}
        score={history.length}
        scoreLabel="Moves"
        best={progress[n]?.stars ? "⭐".repeat(progress[n].stars) : undefined}
      />
      <View className="mt-3 flex-row items-center justify-between px-5">
        <View className="flex-row items-center">
          <Mascot
            variant={GAME.mascot}
            size={34}
            mood={solved ? "cheer" : "happy"}
            animated={false}
          />
          <View className="ml-1">
            <Text className="font-body-black text-sm text-ink">{level.name}</Text>
            <Text className="font-body-bold text-xs text-ink-soft">
              {level.colours} colours · par {level.par} moves
            </Text>
          </View>
        </View>
        <IconButton icon="arrow-undo" label="Undo" onPress={undo} />
      </View>

      <View
        style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
        onLayout={(e) => setArea({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      >
        <View
          style={{
            width: perRow * jarW + (perRow - 1) * GAP,
            flexDirection: "row",
            flexWrap: "wrap",
            justifyContent: "center",
            columnGap: GAP,
            rowGap: 40,
          }}
        >
          {jars.map((jar, i) => (
            <Jar
              key={i}
              jar={jar}
              index={i}
              width={jarW}
              selected={picked === i}
              done={fullUniform(jar)}
              shake={shake?.i === i ? shake.n : null}
              onTap={tapJar}
            />
          ))}
        </View>
        {solved && <Confetti />}
      </View>

      <View className="flex-row justify-center gap-3 pb-4">
        <IconButton icon="grid-outline" label="All levels" onPress={() => setLevelIdx(null)} />
        <IconButton icon="refresh" label="Restart level" onPress={() => startLevel(levelIdx)} />
      </View>

      {result && (
        <LevelDoneModal
          game={GAME}
          title="All sorted!"
          result={result}
          best={progress[n]?.stars}
          hasNext={hasNext}
          onNext={() => startLevel(hasNext ? levelIdx + 1 : levelIdx)}
          onLevels={() => setLevelIdx(null)}
          detail={`${result.moves} moves (par ${level.par})`}
        />
      )}
    </GradientScreen>
  );
}
