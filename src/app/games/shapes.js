import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Text, View } from "react-native";
import {
  GestureDetector,
  useExclusiveGestures,
  usePanGesture,
  useTapGesture,
} from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, ZoomIn } from "react-native-reanimated";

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
import Mascot from "../../components/Mascot";
import StarTimer from "../../components/StarTimer";
import { getGame } from "../../games/registry";
import { getLevel, LEVEL_COUNT, LEVEL_NAMES } from "../../games/shapes/levels";
import { canPlace, cellKey, isComplete, placedCells, rotate } from "../../games/shapes/logic";
import { fmtTime, scoreForTime, starsForTime } from "../../games/timeStars";
import { haptic } from "../../lib/haptics";
import { sfx } from "../../lib/sound";

const GAME = getGame("shapes");
const TRAY_SCALE = 0.55; // tray pieces are drawn smaller than on the board
const now = () => Date.now();
const secondsSince = (t) => (now() - t) / 1000;

const boxOf = (cells) => ({
  w: Math.max(...cells.map((c) => c[0])) + 1,
  h: Math.max(...cells.map((c) => c[1])) + 1,
});

/** A piece's coloured squares, `size` px each. */
function Blocks({ cells, size, colour }) {
  const { w, h } = boxOf(cells);
  return (
    <View style={{ width: w * size, height: h * size }}>
      {cells.map(([x, y]) => (
        <View
          key={`${x},${y}`}
          style={{
            position: "absolute",
            left: x * size + 1,
            top: y * size + 1,
            width: size - 2,
            height: size - 2,
            borderRadius: Math.max(4, size * 0.18),
            backgroundColor: colour,
            borderWidth: 2,
            borderColor: "rgba(255,255,255,0.55)",
          }}
        />
      ))}
    </View>
  );
}

/** A draggable piece (in the tray or on the board). Tap turns it on turning levels. */
function Piece({ piece, cells, left, top, size, hidden, onLift, onDrop, onTurn, drag }) {
  const grab = useRef({ x: 0, y: 0, ax: 0, ay: 0 });
  const pan = usePanGesture({
    runOnJS: true,
    minDistance: 4,
    // Measure from where the finger went down: the pan's own translation only
    // starts once it activates, a few pixels into the drag.
    onBegin: (e) => {
      grab.current = { x: e.x, y: e.y, ax: e.absoluteX, ay: e.absoluteY };
    },
    onActivate: () => onLift(piece.id, grab.current, size, left, top),
    onUpdate: (e) => {
      drag.x.set(e.absoluteX - grab.current.ax);
      drag.y.set(e.absoluteY - grab.current.ay);
    },
    onDeactivate: (e) =>
      onDrop(piece.id, e.absoluteX - grab.current.ax, e.absoluteY - grab.current.ay),
  });
  const tap = useTapGesture({ runOnJS: true, onActivate: () => onTurn(piece.id) });
  const gesture = useExclusiveGestures(pan, tap);
  return (
    <GestureDetector gesture={gesture}>
      <View
        accessibilityRole="button"
        accessibilityLabel={`Piece ${piece.id + 1}`}
        style={{ position: "absolute", left, top, opacity: hidden ? 0 : 1 }}
      >
        <Blocks cells={cells} size={size} colour={piece.colour} />
      </View>
    </GestureDetector>
  );
}

export default function ShapeBuilder() {
  const progress = useLevelProgress(GAME.id);
  const complete = useLevelComplete(GAME.id);

  const [levelIdx, setLevelIdx] = useState(null); // null = level select
  const [shapes, setShapes] = useState({}); // id → current cells (after turns)
  const [placed, setPlaced] = useState({}); // id → { ox, oy } on the board
  const [dragging, setDragging] = useState(null); // { id, startX, startY, grabX, grabY }
  const [seconds, setSeconds] = useState(0);
  const [started, setStarted] = useState(false);
  const [solved, setSolved] = useState(false);
  const [result, setResult] = useState(null);
  const [stage, setStage] = useState(null);
  const startedAt = useRef(0);
  const dragRef = useRef(null); // the drag in progress (gesture callbacks read this)
  const dragX = useSharedValue(0);
  const dragY = useSharedValue(0);
  const drag = useMemo(() => ({ x: dragX, y: dragY }), [dragX, dragY]);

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
    const l = getLevel(i);
    setLevelIdx(i);
    setShapes(Object.fromEntries(l.pieces.map((p) => [p.id, p.cells])));
    setPlaced({});
    setDragging(null);
    setSeconds(0);
    setStarted(false);
    setSolved(false);
    setResult(null);
    sfx("go");
  }, []);

  // ---- layout (all in stage coordinates) ----
  const W = stage?.w ?? 0;
  const H = stage?.h ?? 0;
  const cell = level ? Math.floor(Math.min((W - 40) / level.cols, (H * 0.56) / level.height)) : 30;
  const boardX = level ? (W - cell * level.cols) / 2 : 0;
  const boardY = 8;
  const trayTop = level ? boardY + cell * level.height + 22 : 0;
  const small = Math.floor(cell * TRAY_SCALE);

  // Tray slots: pieces not on the board, flowed into rows.
  const traySlots = useMemo(() => {
    if (!level) return {};
    const slots = {};
    let x = 16;
    let y = trayTop + 8;
    let rowH = 0;
    for (const p of level.pieces) {
      if (placed[p.id]) continue;
      const { w, h } = boxOf(shapes[p.id] ?? p.cells);
      const pw = w * small;
      if (x + pw > W - 16) {
        x = 16;
        y += rowH + 14;
        rowH = 0;
      }
      slots[p.id] = { x, y };
      x += pw + 14;
      rowH = Math.max(rowH, h * small);
    }
    return slots;
  }, [level, placed, shapes, small, trayTop, W]);

  const occupiedExcept = (id) => {
    const occ = new Set();
    for (const [pid, at] of Object.entries(placed)) {
      if (Number(pid) === id) continue;
      placedCells(shapes[pid], at.ox, at.oy).forEach(([x, y]) => occ.add(cellKey(x, y)));
    }
    return occ;
  };

  const lift = (id, grab, size, left, top) => {
    if (solved) return;
    if (!started) {
      setStarted(true);
      startedAt.current = now();
    }
    dragX.set(0);
    dragY.set(0);
    // The full-size piece keeps the grabbed point under the finger.
    const k = cell / size;
    const d = { id, startX: left + grab.x - grab.x * k, startY: top + grab.y - grab.y * k };
    dragRef.current = d;
    setDragging(d);
    haptic.tap();
    sfx("tap");
  };

  const drop = (id, dx, dy) => {
    const d = dragRef.current;
    dragRef.current = null;
    setDragging(null);
    if (!d || d.id !== id) return;
    const tlx = d.startX + dx;
    const tly = d.startY + dy;
    const ox = Math.round((tlx - boardX) / cell);
    const oy = Math.round((tly - boardY) / cell);
    const cells = shapes[id];
    const occ = occupiedExcept(id);
    if (canPlace(level, occ, cells, ox, oy)) {
      const next = { ...placed, [id]: { ox, oy } };
      setPlaced(next);
      haptic.success();
      placedCells(cells, ox, oy).forEach(([x, y]) => occ.add(cellKey(x, y)));
      if (isComplete(level, occ)) {
        const time = Math.floor(secondsSince(startedAt.current));
        setSeconds(time);
        setSolved(true);
        sfx("solved");
        const stars = starsForTime(time, level.goal);
        const res = complete(n, stars, scoreForTime(time, level.goal));
        setTimeout(() => setResult({ ...res, time }), 1300);
      } else {
        sfx("slide");
      }
      return;
    }
    // Didn't fit: back to the tray.
    if (placed[id]) {
      const next = { ...placed };
      delete next[id];
      setPlaced(next);
    }
    haptic.select();
    sfx("select");
  };

  const turn = (id) => {
    if (solved || !level.rotate) {
      if (!level.rotate) haptic.select();
      return;
    }
    const next = rotate(shapes[id]);
    setShapes((s) => ({ ...s, [id]: next }));
    sfx("switch");
    haptic.tap();
    if (placed[id] && !canPlace(level, occupiedExcept(id), next, placed[id].ox, placed[id].oy)) {
      const p = { ...placed };
      delete p[id];
      setPlaced(p);
    }
  };

  const dragStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: dragX.value }, { translateY: dragY.value }],
  }));

  // Back inside a level returns to the picker, asking first once you've started.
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
        blurb="Drag the coloured pieces onto the outline to rebuild the picture. On later levels, tap a piece to turn it!"
        levelNames={LEVEL_NAMES}
        progress={progress}
        onPick={startLevel}
      />
    );
  }

  const draggingPiece = dragging ? level.pieces.find((p) => p.id === dragging.id) : null;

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
      <View className="mt-2 flex-row items-center px-4">
        <Mascot
          variant={GAME.mascot}
          size={32}
          mood={solved ? "cheer" : "happy"}
          animated={false}
        />
        <View className="ml-1 flex-1">
          <Text className="font-body-black text-sm text-white">{level.name}</Text>
          <Text className="font-body-bold text-xs text-white/60">
            {level.pieces.length} pieces{level.rotate ? " · tap a piece to turn it" : ""}
          </Text>
        </View>
      </View>

      <View
        style={{ flex: 1, marginTop: 8 }}
        onLayout={(e) =>
          setStage({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })
        }
      >
        {stage && (
          <>
            {/* the outline */}
            <Animated.View
              key={levelIdx}
              entering={ZoomIn.duration(260)}
              style={{ position: "absolute", left: boardX - 8, top: boardY - 8 }}
            >
              <View
                accessibilityLabel="Picture outline"
                style={{
                  width: cell * level.cols + 16,
                  height: cell * level.height + 16,
                  borderRadius: 20,
                  backgroundColor: "rgba(0,0,0,0.3)",
                  borderWidth: 1.5,
                  borderColor: "rgba(127,224,200,0.2)",
                }}
              >
                {[...level.target].map((k) => {
                  const [x, y] = k.split(",").map(Number);
                  return (
                    <View
                      key={k}
                      style={{
                        position: "absolute",
                        left: 8 + x * cell + 1,
                        top: 8 + y * cell + 1,
                        width: cell - 2,
                        height: cell - 2,
                        borderRadius: Math.max(4, cell * 0.18),
                        backgroundColor: "rgba(255,255,255,0.06)",
                        borderWidth: 1.5,
                        borderStyle: "dashed",
                        borderColor: "rgba(255,255,255,0.25)",
                      }}
                    />
                  );
                })}
              </View>
            </Animated.View>

            {/* the tray */}
            <View
              pointerEvents="none"
              style={{
                position: "absolute",
                left: 10,
                right: 10,
                top: trayTop - 6,
                bottom: 6,
                borderRadius: 22,
                backgroundColor: "rgba(255,255,255,0.07)",
                borderWidth: 1,
                borderColor: "rgba(255,255,255,0.1)",
              }}
            />

            {level.pieces.map((p) => {
              const at = placed[p.id];
              const onBoard = Boolean(at);
              const slot = traySlots[p.id];
              if (!onBoard && !slot) return null;
              const size = onBoard ? cell : small;
              return (
                <Piece
                  key={p.id}
                  piece={p}
                  cells={shapes[p.id]}
                  size={size}
                  left={onBoard ? boardX + at.ox * cell : slot.x}
                  top={onBoard ? boardY + at.oy * cell : slot.y}
                  hidden={dragging?.id === p.id}
                  onLift={lift}
                  onDrop={drop}
                  onTurn={turn}
                  drag={drag}
                />
              );
            })}

            {draggingPiece && (
              <Animated.View
                pointerEvents="none"
                style={[
                  {
                    position: "absolute",
                    left: dragging.startX,
                    top: dragging.startY,
                    opacity: 0.92,
                  },
                  dragStyle,
                ]}
              >
                <Blocks
                  cells={shapes[draggingPiece.id]}
                  size={cell}
                  colour={draggingPiece.colour}
                />
              </Animated.View>
            )}
            {solved && <Confetti />}
          </>
        )}
      </View>

      <View className="flex-row items-center justify-center gap-4 pb-4">
        <StageButton icon="grid-outline" label="All levels" onPress={() => setLevelIdx(null)} />
        <StageButton icon="refresh" label="Restart level" onPress={() => startLevel(levelIdx)} />
      </View>

      {result && (
        <LevelDoneModal
          game={GAME}
          title="Picture complete!"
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
