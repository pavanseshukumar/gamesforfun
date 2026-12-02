import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useCallback, useEffect, useState } from "react";
import { Text, View } from "react-native";
import { GestureDetector, useTapGesture } from "react-native-gesture-handler";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
  ZoomIn,
} from "react-native-reanimated";
import Svg, { Polyline } from "react-native-svg";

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
import { getLevel, LEVEL_COUNT, LEVEL_NAMES } from "../../games/mirrors/levels";
import { cellKey, DIRS, starsFor, tapMirror, trace } from "../../games/mirrors/logic";
import { getGame } from "../../games/registry";
import { haptic } from "../../lib/haptics";
import { sfx } from "../../lib/sound";
import { settle } from "../../lib/motion";

const GAME = getGame("mirrors");
const BUDDIES = Object.keys(MASCOTS);
const BEAM = "#FFE45C";
const SHADOW = "#141733";
const PAD = 8; // inside the board card
const GUTTER = 0.9; // the torch's column, in cells

/** Size of one square on screen. */
const cellFor = (area, level) =>
  area
    ? Math.floor(
        Math.min((area.w - 2 * PAD) / (level.cols + GUTTER), (area.h - 2 * PAD) / level.rows),
      )
    : 40;

/** A mirror: a silver plank on a diagonal. It swings round when tapped. */
function Mirror({ x, y, cell, way, hot }) {
  const turn = useSharedValue(way === "/" ? -45 : 45);
  useEffect(() => {
    turn.set(settle(way === "/" ? -45 : 45));
  }, [turn, way]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }] }));
  const len = cell * 1.04;
  const thick = Math.max(6, cell * 0.17);
  return (
    <View
      pointerEvents="none"
      style={{
        position: "absolute",
        left: x * cell,
        top: y * cell,
        width: cell,
        height: cell,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <View
        style={{
          position: "absolute",
          width: cell * 0.5,
          height: cell * 0.5,
          borderRadius: cell * 0.25,
          backgroundColor: "rgba(255,255,255,0.08)",
        }}
      />
      <Animated.View
        style={[
          {
            width: len,
            height: thick,
            borderRadius: thick / 2,
            backgroundColor: hot ? "#FFFFFF" : "#D9E6F7",
            borderWidth: 2,
            borderColor: hot ? "#FFD23F" : "#8FA6C8",
          },
          style,
        ]}
      />
    </View>
  );
}

/** A sleeping buddy: a shadow until the beam reaches them, then they wake up. */
function Sleeper({ x, y, cell, variant, lit }) {
  const bounce = useSharedValue(1);
  useEffect(() => {
    if (lit) bounce.set(withSequence(withTiming(1.25, { duration: 140 }), settle(1)));
  }, [bounce, lit]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: bounce.value }] }));
  const size = cell * 0.78;
  return (
    <View
      pointerEvents="none"
      style={{
        position: "absolute",
        left: x * cell,
        top: y * cell,
        width: cell,
        height: cell,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {lit && (
        <View
          style={{
            position: "absolute",
            width: cell * 0.95,
            height: cell * 0.95,
            borderRadius: cell,
            backgroundColor: "rgba(255,228,92,0.45)",
          }}
        />
      )}
      <Animated.View style={style}>
        <Mascot
          variant={variant}
          size={size}
          mood={lit ? "cheer" : "happy"}
          animated={false}
          silhouette={lit ? null : SHADOW}
        />
      </Animated.View>
      {!lit && (
        <Text
          style={{
            position: "absolute",
            right: cell * 0.04,
            top: 0,
            fontSize: Math.max(10, cell * 0.24),
            color: "#C9CFFF",
          }}
          className="font-body-black"
        >
          z
        </Text>
      )}
    </View>
  );
}

function Wall({ x, y, cell }) {
  return (
    <View
      pointerEvents="none"
      style={{
        position: "absolute",
        left: x * cell + 2,
        top: y * cell + 2,
        width: cell - 4,
        height: cell - 4,
        borderRadius: cell * 0.16,
        backgroundColor: "#C77A4C",
        borderBottomWidth: 4,
        borderColor: "#8F4F2C",
        justifyContent: "space-evenly",
        overflow: "hidden",
      }}
    >
      <View style={{ height: 2, backgroundColor: "rgba(0,0,0,0.18)" }} />
      <View style={{ height: 2, backgroundColor: "rgba(0,0,0,0.18)" }} />
    </View>
  );
}

/** The light beam: a soft glow under a bright core. */
function Beam({ points, width, height, cell, solved }) {
  const glow = useSharedValue(0.55);
  useEffect(() => {
    glow.set(withRepeat(withTiming(0.95, { duration: 700 }), -1, true));
  }, [glow]);
  const style = useAnimatedStyle(() => ({ opacity: glow.value }));
  const pts = points.map(([x, y]) => `${x},${y}`).join(" ");
  return (
    <>
      <Animated.View
        pointerEvents="none"
        style={[{ position: "absolute", left: 0, top: 0, width, height }, style]}
      >
        <Svg width={width} height={height}>
          <Polyline
            points={pts}
            fill="none"
            stroke={solved ? "#FFF3A6" : BEAM}
            strokeOpacity={0.35}
            strokeWidth={cell * 0.38}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      </Animated.View>
      <Svg
        width={width}
        height={height}
        pointerEvents="none"
        style={{ position: "absolute", left: 0, top: 0 }}
      >
        <Polyline
          points={pts}
          fill="none"
          stroke="#FFFBE0"
          strokeWidth={Math.max(3, cell * 0.09)}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    </>
  );
}

/** The beam's corners in board pixels (grid starts at `left`). */
function beamPoints(level, t, cell, left) {
  const at = (x, y) => [left + (x + 0.5) * cell, (y + 0.5) * cell];
  const pts = [[left - cell * GUTTER * 0.4, (level.source.y + 0.5) * cell]];
  for (const p of t.path) pts.push(at(p.x, p.y));
  const last = t.path.at(-1);
  const out = t.end.x < 0 || t.end.y < 0 || t.end.x >= level.cols || t.end.y >= level.rows;
  if (out) {
    // Run on to the board's edge.
    const [cx, cy] = at(t.end.x, t.end.y);
    const from = last ?? { x: t.end.x - DIRS.E[0], y: t.end.y };
    const [dx, dy] = [t.end.x - from.x, t.end.y - from.y];
    pts.push([cx - (dx * cell) / 2, cy - (dy * cell) / 2]);
  } else if (last && level.walls.has(cellKey(last.x, last.y))) {
    // Stop at the wall's face.
    const [dx, dy] = DIRS[last.dir];
    const [cx, cy] = pts.pop();
    pts.push([cx - (dx * cell) / 2, cy - (dy * cell) / 2]);
  }
  return pts;
}

export default function MirrorLights() {
  const progress = useLevelProgress(GAME.id);
  const complete = useLevelComplete(GAME.id);

  const [levelIdx, setLevelIdx] = useState(null); // null = level select
  const [mirrors, setMirrors] = useState({});
  const [taps, setTaps] = useState(0);
  const [solved, setSolved] = useState(false);
  const [result, setResult] = useState(null);
  const [area, setArea] = useState(null);

  const level = levelIdx == null ? null : getLevel(levelIdx);
  const n = levelIdx == null ? 0 : levelIdx + 1;
  const hasNext = levelIdx != null && levelIdx < LEVEL_COUNT - 1;

  const startLevel = useCallback((i) => {
    setLevelIdx(i);
    setMirrors(getLevel(i).start);
    setTaps(0);
    setSolved(false);
    setResult(null);
    sfx("go");
  }, []);

  const cell = level ? cellFor(area, level) : 40;
  const left = cell * GUTTER;

  const tap = useTapGesture({
    runOnJS: true,
    onActivate: (e) => {
      if (solved || !level) return;
      const x = Math.floor((e.x - left) / cell);
      const y = Math.floor(e.y / cell);
      const k = cellKey(x, y);
      if (!mirrors[k]) {
        haptic.select();
        return;
      }
      const next = tapMirror(mirrors, x, y);
      const before = trace(level, mirrors).lit.size;
      const t = trace(level, next);
      const count = taps + 1;
      setMirrors(next);
      setTaps(count);
      haptic.tap();
      if (t.lit.size === level.lamps.length) {
        setSolved(true);
        haptic.success();
        sfx("solved");
        const stars = starsFor(count, level.par);
        const res = complete(n, stars, Math.max(10, 100 - Math.max(0, count - level.par) * 10));
        setTimeout(() => setResult({ ...res, taps: count }), 1400);
      } else if (t.lit.size > before) {
        sfx("pop3");
      } else {
        sfx("switch");
      }
    },
  });

  // Back inside a level returns to the picker, asking first once you've turned a mirror.
  const levelBack = useLevelBack({
    theme: GAME.id,
    inLevel: level != null,
    inProgress: level != null && taps > 0 && !solved,
    onLeave: () => setLevelIdx(null),
  });

  if (level == null) {
    return (
      <LevelSelectScreen
        game={GAME}
        blurb="The buddies are fast asleep in the dark! Tap a mirror to turn it and bounce the torch's beam to every buddy to wake them up."
        levelNames={LEVEL_NAMES}
        progress={progress}
        onPick={startLevel}
      />
    );
  }

  const t = trace(level, mirrors);
  const lit = t.lit;
  const hot = new Set(t.path.map((p) => cellKey(p.x, p.y)));
  const boardW = left + cell * level.cols;
  const boardH = cell * level.rows;
  const points = beamPoints(level, t, cell, left);
  const sy = (level.source.y + 0.5) * cell;

  return (
    <GameStage theme={GAME.id} confirmExit={false}>
      {levelBack.prompt}
      <StageHeader
        onBack={levelBack.onBack}
        title={`Level ${n} · taps`}
        value={taps}
        best={progress[n]?.stars ? "★".repeat(progress[n].stars) : undefined}
      />
      <View className="mt-2 px-4">
        <View className="flex-row items-center">
          <Mascot
            variant={GAME.mascot}
            size={32}
            mood={solved ? "cheer" : "happy"}
            animated={false}
          />
          <View className="ml-1 flex-1">
            <Text className="font-body-black text-sm text-white">{level.name}</Text>
            <Text className="font-body-bold text-xs text-white/60">
              {solved
                ? "Everyone's awake!"
                : taps === 0
                  ? "Tap a mirror to turn it and steer the light"
                  : `${lit.size} of ${level.lamps.length} buddies awake`}
            </Text>
          </View>
          <View className="flex-row items-center rounded-full bg-white/10 px-3 py-1">
            {[0, 1, 2].map((i) => (
              <Ionicons key={i} name="star" size={11} color="#FFD84D" />
            ))}
            <Text className="ml-1 font-body-black text-xs text-white">
              in {level.par} {level.par === 1 ? "tap" : "taps"}
            </Text>
          </View>
        </View>
      </View>

      <View
        style={{
          flex: 1,
          margin: 8,
          marginTop: 12,
          alignItems: "center",
          justifyContent: "center",
        }}
        onLayout={(e) => setArea({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      >
        {area && (
          <Animated.View key={levelIdx} entering={ZoomIn.duration(280)}>
            <View
              style={{
                width: boardW + 2 * PAD,
                height: boardH + 2 * PAD,
                borderRadius: 22,
                overflow: "hidden",
                padding: PAD,
                borderWidth: 1.5,
                borderColor: "rgba(255,210,63,0.22)",
              }}
            >
              <LinearGradient
                colors={["#3A3F86", "#262A5C"]}
                style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
              />
              <GestureDetector gesture={tap}>
                <View accessibilityLabel="Mirror room" style={{ width: boardW, height: boardH }}>
                  {/* floor tiles */}
                  {Array.from({ length: level.rows }, (_, y) =>
                    Array.from({ length: level.cols }, (_, x) => (
                      <View
                        key={`${x},${y}`}
                        pointerEvents="none"
                        style={{
                          position: "absolute",
                          left: left + x * cell + 2,
                          top: y * cell + 2,
                          width: cell - 4,
                          height: cell - 4,
                          borderRadius: cell * 0.16,
                          backgroundColor: (x + y) % 2 ? "#454B98" : "#40468F",
                        }}
                      />
                    )),
                  )}
                  <Beam
                    points={points}
                    width={boardW}
                    height={boardH}
                    cell={cell}
                    solved={solved}
                  />
                  {/* the torch */}
                  <View
                    pointerEvents="none"
                    style={{
                      position: "absolute",
                      left: 0,
                      top: sy - cell * 0.36,
                      width: left * 0.86,
                      height: cell * 0.72,
                      borderRadius: cell * 0.36,
                      backgroundColor: "#FFD23F",
                      borderWidth: 3,
                      borderColor: "#FFF3A6",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Ionicons name="sunny" size={cell * 0.42} color="#E08A00" />
                  </View>
                  <View
                    pointerEvents="none"
                    style={{
                      position: "absolute",
                      left,
                      top: 0,
                      width: cell * level.cols,
                      height: boardH,
                    }}
                  >
                    {[...level.walls].map((k) => {
                      const [x, y] = k.split(",").map(Number);
                      return <Wall key={k} x={x} y={y} cell={cell} />;
                    })}
                    {level.lamps.map(([x, y], i) => (
                      <Sleeper
                        key={`${x},${y}`}
                        x={x}
                        y={y}
                        cell={cell}
                        variant={BUDDIES[(i + levelIdx * 3) % BUDDIES.length]}
                        lit={lit.has(cellKey(x, y))}
                      />
                    ))}
                    {Object.entries(mirrors).map(([k, way]) => {
                      const [x, y] = k.split(",").map(Number);
                      return <Mirror key={k} x={x} y={y} cell={cell} way={way} hot={hot.has(k)} />;
                    })}
                  </View>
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
          title="Rise and shine!"
          result={result}
          best={progress[n]?.stars}
          hasNext={hasNext}
          onNext={() => startLevel(hasNext ? levelIdx + 1 : levelIdx)}
          onLevels={() => setLevelIdx(null)}
          detail={`${result.taps} ${result.taps === 1 ? "tap" : "taps"} (3★ in ${level.par})`}
        />
      )}
    </GameStage>
  );
}
