import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
  ZoomIn,
} from "react-native-reanimated";

import { IconButton, PrimaryButton } from "../../components/Buttons";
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
import { LEVEL_COUNT, LEVEL_NAMES, LEVELS } from "../../games/dominoes/levels";
import {
  BELL_R,
  createDominoWorld,
  DOMINO,
  layout,
  slotsOf,
  starsForTries,
  STEP_S,
  WORLD,
} from "../../games/dominoes/world";
import { getGame } from "../../games/registry";
import { haptic } from "../../lib/haptics";
import { sfx } from "../../lib/sound";
import { cardShadow } from "../../theme";

const GAME = getGame("dominoes");
const COLOURS = ["#FF6B8B", "#FFB43C", "#4FB7FF", "#7BD66B", "#B67CFF", "#FF8A4C"];
const now = () => Date.now();
const NO_FILL = new Set();

/** Where the view starts (world y): just above the highest thing in the level. */
function viewTopOf(lay) {
  const tops = [
    ...lay.chain.map((d) => d.y - DOMINO.h),
    ...lay.decoys.map((d) => d.y - DOMINO.h),
    lay.bell.y - BELL_R - 30,
  ];
  return Math.min(...tops) - 40;
}

/** One domino, drawn from the shared poses ([pivotX, pivotY, angle] each). */
function DominoSprite({ poses, index, scale, top, colour }) {
  const w = DOMINO.w * scale;
  const h = DOMINO.h * scale;
  const style = useAnimatedStyle(() => {
    const o = index * 3;
    const px = poses.value[o];
    const py = poses.value[o + 1];
    const a = poses.value[o + 2];
    // Centre = pivot (front bottom corner) + rotated (-w/2, -h/2).
    const dx = -DOMINO.w / 2;
    const dy = -DOMINO.h / 2;
    const cx = px + dx * Math.cos(a) - dy * Math.sin(a);
    const cy = py + dx * Math.sin(a) + dy * Math.cos(a);
    return {
      transform: [
        { translateX: cx * scale - w / 2 },
        { translateY: (cy - top) * scale - h / 2 },
        { rotate: `${a}rad` },
      ],
    };
  });
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: "absolute",
          left: 0,
          top: 0,
          width: w,
          height: h,
          borderRadius: Math.max(2, w * 0.3),
          backgroundColor: "#FFFFFF",
          borderWidth: Math.max(1.5, scale * 1.6),
          borderColor: colour,
          alignItems: "center",
          justifyContent: "space-evenly",
        },
        style,
      ]}
    >
      <View
        style={{ width: w * 0.36, height: w * 0.36, borderRadius: w, backgroundColor: colour }}
      />
      <View style={{ width: w * 0.7, height: 1.5, backgroundColor: colour }} />
      <View
        style={{ width: w * 0.36, height: w * 0.36, borderRadius: w, backgroundColor: colour }}
      />
    </Animated.View>
  );
}

function Bell({ x, y, scale, top, ring }) {
  const swing = useSharedValue(0);
  useEffect(() => {
    if (!ring) return;
    const t = { duration: 90 };
    swing.set(withRepeat(withSequence(withTiming(-22, t), withTiming(22, t), withTiming(0, t)), 4));
  }, [ring, swing]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${swing.value}deg` }] }));
  const r = BELL_R * scale;
  return (
    <>
      {/* the post */}
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          left: (x + BELL_R + 4) * scale,
          top: (y - BELL_R - 8 - top) * scale,
          width: 5,
          height: (WORLD.ground - y + BELL_R + 8) * scale,
          borderRadius: 3,
          backgroundColor: "#8A6A4A",
        }}
      />
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          left: x * scale - 2,
          top: (y - BELL_R - 10 - top) * scale,
          width: (BELL_R + 6) * scale + 4,
          height: 4,
          borderRadius: 2,
          backgroundColor: "#8A6A4A",
        }}
      />
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: "absolute",
            left: x * scale - r * 1.3,
            top: (y - top) * scale - r * 1.3,
            width: r * 2.6,
            height: r * 2.6,
            alignItems: "center",
            justifyContent: "center",
          },
          style,
        ]}
      >
        {ring && (
          <View
            style={{
              position: "absolute",
              width: r * 2.6,
              height: r * 2.6,
              borderRadius: r * 2,
              backgroundColor: "rgba(255,210,63,0.45)",
            }}
          />
        )}
        <Ionicons name="notifications" size={r * 2.2} color="#FFC531" />
      </Animated.View>
    </>
  );
}

export default function DominoDash() {
  const progress = useLevelProgress(GAME.id);
  const complete = useLevelComplete(GAME.id);

  const [levelIdx, setLevelIdx] = useState(null); // null = level select
  const [filled, setFilled] = useState(NO_FILL);
  const [phase, setPhase] = useState("edit"); // edit | run | missed | done
  const [tries, setTries] = useState(0);
  const [ring, setRing] = useState(false);
  const [result, setResult] = useState(null);
  const [area, setArea] = useState(null);
  const [pieceCount, setPieceCount] = useState(0);
  const world = useRef(null);
  const poses = useSharedValue([]);

  const level = levelIdx == null ? null : LEVELS[levelIdx];
  const lay = useMemo(() => (level ? layout(level) : null), [level]);
  const slots = useMemo(() => (lay ? slotsOf(lay) : []), [lay]);
  const n = levelIdx == null ? 0 : levelIdx + 1;
  const hasNext = levelIdx != null && levelIdx < LEVEL_COUNT - 1;

  /** A fresh standing world with these slots filled. */
  const build = useCallback(
    (lvl, fill) => {
      const w = createDominoWorld(lvl, fill);
      world.current = w;
      poses.set(w.poses());
      setPieceCount(w.pieces.length);
    },
    [poses],
  );

  const startLevel = useCallback(
    (i) => {
      setLevelIdx(i);
      setFilled(NO_FILL);
      setPhase("edit");
      setTries(0);
      setRing(false);
      setResult(null);
      build(LEVELS[i], NO_FILL);
      sfx("go");
    },
    [build],
  );

  const toggle = (k) => {
    if (phase !== "edit") return;
    const next = new Set(filled);
    if (next.has(k)) next.delete(k);
    else if (next.size >= lay.supply) {
      haptic.error();
      sfx("wrong");
      return;
    } else next.add(k);
    haptic.tap();
    sfx(next.has(k) ? "tap" : "select");
    setFilled(next);
    build(level, next);
  };

  const go = () => {
    if (phase !== "edit") return;
    if (filled.size < lay.supply) {
      haptic.select();
      sfx("select");
      return;
    }
    build(level, filled);
    setTries((t) => t + 1);
    setPhase("run");
    haptic.tap();
    sfx("whoosh");
    world.current.push();
  };

  const retry = () => {
    build(level, filled);
    setRing(false);
    setPhase("edit");
  };

  // Run the chain at a fixed 60 Hz.
  useEffect(() => {
    if (phase !== "run") return undefined;
    const w = world.current;
    let raf = 0;
    let last = now();
    let acc = 0;
    let still = 0;
    let lastClack = 0;
    const tick = () => {
      const t = now();
      acc += Math.min(0.1, (t - last) / 1000);
      last = t;
      while (acc >= STEP_S) {
        w.step(STEP_S);
        acc -= STEP_S;
      }
      poses.set(w.poses());
      for (const e of w.drain()) {
        if (e.type === "clack" && t - lastClack > 45) {
          lastClack = t;
          sfx("tick");
        } else if (e.type === "ring") {
          setRing(true);
          sfx("win");
          haptic.success();
        }
      }
      if (w.rung) {
        setPhase("done");
        return;
      }
      still = w.settled() ? still + 1 : 0;
      if (still > 30) {
        setPhase("missed");
        sfx("wrong");
        haptic.error();
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, poses]);

  // Cleared: record it, then show the modal.
  useEffect(() => {
    if (phase !== "done") return undefined;
    const stars = starsForTries(tries);
    const res = complete(n, stars, Math.max(10, 100 - (tries - 1) * 20));
    const id = setTimeout(() => setResult({ ...res, tries }), 1600);
    return () => clearTimeout(id);
  }, [phase, tries, n, complete]);

  if (level == null) {
    return (
      <LevelSelectScreen
        game={GAME}
        blurb="Tap the empty spots to place your dominoes, then press Go! Fill the right gaps so the whole chain falls and rings the bell."
        levelNames={LEVEL_NAMES}
        progress={progress}
        onPick={startLevel}
      />
    );
  }

  const top = viewTopOf(lay);
  const scale = area ? Math.min(area.w / WORLD.w, area.h / (WORLD.ground + 24 - top)) : 1;
  const boardW = WORLD.w * scale;
  const boardH = (WORLD.ground + 24 - top) * scale;
  const left = lay.supply - filled.size;
  const first = lay.chain[0];
  const message =
    phase === "missed"
      ? "So close! The chain stopped. Move a domino and try again."
      : phase === "done"
        ? "Ding ding! You rang the bell!"
        : phase === "run"
          ? "Here it goes…"
          : left > 0
            ? `Tap an empty spot to place a domino (${left} left)`
            : "All placed! Press Go!";

  return (
    <GradientScreen theme={GAME.id} edges={["top", "bottom"]}>
      <GameHeader
        title={`Level ${n}`}
        score={tries}
        scoreLabel="Tries"
        popScore={false}
        best={progress[n]?.stars ? "⭐".repeat(progress[n].stars) : undefined}
      />
      <View className="mt-3 px-5">
        <View style={cardShadow} className="rounded-3xl bg-white px-4 py-3">
          <View className="flex-row items-center justify-between">
            <Text className="font-body-black text-sm text-ink">{level.name}</Text>
            <View className="flex-row gap-1">
              {Array.from({ length: lay.supply }, (_, i) => (
                <View
                  key={i}
                  style={{
                    width: 9,
                    height: 20,
                    borderRadius: 3,
                    borderWidth: 2,
                    borderColor: i < left ? COLOURS[i % COLOURS.length] : "#D8DCE6",
                    backgroundColor: i < left ? "#FFFFFF" : "#EEF0F5",
                  }}
                />
              ))}
            </View>
          </View>
          <Text className="mt-1 font-body-bold text-xs text-ink-soft">{message}</Text>
        </View>
      </View>

      <View
        style={{ flex: 1, margin: 8, alignItems: "center", justifyContent: "flex-end" }}
        onLayout={(e) => setArea({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      >
        {area && (
          <Animated.View key={levelIdx} entering={ZoomIn.duration(260)}>
            <View style={{ width: boardW, height: boardH }}>
              {/* ground and steps */}
              <View
                pointerEvents="none"
                style={{
                  position: "absolute",
                  left: 0,
                  right: 0,
                  top: (WORLD.ground - top) * scale,
                  bottom: 0,
                  borderRadius: 14,
                  backgroundColor: "#7BD66B",
                }}
              />
              {lay.steps.map((s, i) => (
                <View
                  key={`s${i}`}
                  pointerEvents="none"
                  style={{
                    position: "absolute",
                    left: s.x * scale,
                    top: (s.y - top) * scale,
                    width: s.w * scale,
                    height: s.h * scale + 4,
                    borderTopLeftRadius: 8,
                    borderTopRightRadius: 8,
                    backgroundColor: "#D9A066",
                    borderTopWidth: 5,
                    borderColor: "#7BD66B",
                  }}
                />
              ))}
              {lay.shelves.map((s, i) => (
                <View
                  key={`h${i}`}
                  pointerEvents="none"
                  style={{
                    position: "absolute",
                    left: s.x * scale,
                    top: (s.y - top) * scale,
                    width: s.w * scale,
                    height: s.h * scale,
                    borderRadius: 4,
                    backgroundColor: "#B07A4A",
                  }}
                />
              ))}

              {/* the pusher */}
              <View
                pointerEvents="none"
                style={{
                  position: "absolute",
                  left: Math.max(0, (first.x - 30) * scale - 30),
                  top: (first.y - top) * scale - 44,
                }}
              >
                <Mascot
                  variant={GAME.mascot}
                  size={40}
                  mood={phase === "done" ? "cheer" : phase === "missed" ? "wow" : "happy"}
                  animated={false}
                />
              </View>

              <Bell x={lay.bell.x} y={lay.bell.y} scale={scale} top={top} ring={ring} />

              {/* empty slots: tap to place or take back a domino */}
              {slots.map((s, k) =>
                filled.has(k) && phase !== "edit" ? null : (
                  <Pressable
                    key={`slot${k}`}
                    accessibilityRole="button"
                    accessibilityLabel={`Slot ${k + 1}`}
                    onPress={() => toggle(k)}
                    hitSlop={8}
                    style={{
                      position: "absolute",
                      left: (s.x - 12) * scale,
                      top: (s.y - DOMINO.h - 8 - top) * scale,
                      width: 24 * scale,
                      height: (DOMINO.h + 8) * scale,
                      alignItems: "center",
                      justifyContent: "flex-end",
                    }}
                  >
                    {!filled.has(k) && (
                      <View
                        style={{
                          width: DOMINO.w * scale + 4,
                          height: DOMINO.h * scale,
                          borderRadius: 4,
                          borderWidth: 2,
                          borderStyle: "dashed",
                          borderColor: "#1A1A40",
                          backgroundColor: "rgba(255,255,255,0.55)",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <Ionicons name="add" size={Math.max(10, 10 * scale)} color="#1A1A40" />
                      </View>
                    )}
                  </Pressable>
                ),
              )}

              {Array.from({ length: pieceCount }, (_, i) => (
                <DominoSprite
                  key={`${tries}-${filled.size}-${i}`}
                  poses={poses}
                  index={i}
                  scale={scale}
                  top={top}
                  colour={COLOURS[i % COLOURS.length]}
                />
              ))}
            </View>
          </Animated.View>
        )}
        {phase === "done" && <Confetti />}
      </View>

      <View className="flex-row items-center justify-center gap-3 px-5 pb-4">
        <IconButton icon="grid-outline" label="All levels" onPress={() => setLevelIdx(null)} />
        {phase === "missed" ? (
          <PrimaryButton title="Try again" icon="refresh" onPress={retry} />
        ) : (
          <PrimaryButton
            title="Go!"
            icon="play"
            onPress={go}
            style={{ opacity: phase === "edit" && left === 0 ? 1 : 0.4 }}
          />
        )}
        <IconButton icon="refresh" label="Restart level" onPress={() => startLevel(levelIdx)} />
      </View>

      {result && (
        <LevelDoneModal
          game={GAME}
          title="Ding ding!"
          result={result}
          best={progress[n]?.stars}
          hasNext={hasNext}
          onNext={() => startLevel(hasNext ? levelIdx + 1 : levelIdx)}
          onLevels={() => setLevelIdx(null)}
          detail={`Rang the bell on try ${result.tries} (3★ on the first try)`}
        />
      )}
    </GradientScreen>
  );
}
