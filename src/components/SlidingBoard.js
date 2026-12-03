import { useCallback, useEffect, useRef } from "react";
import { Text, View } from "react-native";
import {
  GestureDetector,
  useExclusiveGestures,
  usePanGesture,
  useTapGesture,
} from "react-native-gesture-handler";
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
  ZoomIn,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { blankOf, sizeOf } from "../games/sliding";
import PuzzleArt from "./PuzzleArt";
import { settle } from "../lib/motion";

const GAP = 6;
const PAD = 8;

// A touch that moves less than this is a tap, even if the drag tracker woke up.
const TAP_SLOP = 10;

/**
 * One picture tile. Tap it, or drag it toward the gap: it follows the finger
 * along that one direction (never past the gap), and slides in once dragged
 * a quarter of the way or flicked; otherwise it glides back.
 *
 * The board's live layout is kept on the UI thread: `slot` (this tile's cell)
 * and the board's shared `gap`. A move swaps them there at once, so the next
 * touch, however quick, already sees the new gap. React's board catches up a
 * moment later and agrees. Waiting for React instead let a fast second move aim
 * at the old gap: it slid onto a neighbour, was refused and bounced back.
 */
function Tile({ id, index, size, tile, variant, inner, showNumber, onMove, gap, locked, pending }) {
  const cell = tile + GAP;
  const x = useSharedValue((index % size) * cell);
  const y = useSharedValue(Math.floor(index / size) * cell);
  const slot = useSharedValue(index); // the cell this tile owns right now
  const drag = useSharedValue(0); // how far the finger has pulled it toward the gap
  const way = useSharedValue({ dx: 0, dy: 0 }); // the direction this drag may go
  const press = useSharedValue(1);
  const moveRef = useRef(onMove);
  useEffect(() => {
    moveRef.current = onMove;
  }, [onMove]);

  // React's board moved this tile (a new puzzle, a reset, or a move it accepted).
  // While gesture moves are still on their way to React, the UI thread is ahead:
  // leave it be, or a tile would glide back and forth.
  useEffect(() => {
    if (pending.get() > 0 || slot.get() === index) return;
    slot.set(index);
    x.set(settle((index % size) * cell));
    y.set(settle(Math.floor(index / size) * cell));
  }, [index, size, cell, slot, x, y, pending]);

  // Which way this tile may slide now: toward the gap if they touch, else nowhere.
  const dirNow = () => {
    "worklet";
    if (locked.value) return { dx: 0, dy: 0 };
    const s = slot.value;
    const g = gap.value;
    const dx = (g % size) - (s % size);
    const dy = Math.floor(g / size) - Math.floor(s / size);
    if (Math.abs(dx) + Math.abs(dy) !== 1) return { dx: 0, dy: 0 };
    return { dx, dy };
  };

  // React's answer to a move. If it refused, undo the swap and glide back.
  const report = useCallback(
    (from, to) => {
      const ok = moveRef.current?.(from) !== false;
      pending.set(Math.max(0, pending.get() - 1));
      if (ok) return;
      slot.set(from);
      gap.set(to);
      x.set(settle((from % size) * cell));
      y.set(settle(Math.floor(from / size) * cell));
    },
    [pending, slot, gap, x, y, size, cell],
  );
  // A tap on a tile that can't move: let the board answer (a gentle nudge).
  const ask = useCallback((from) => {
    moveRef.current?.(from);
  }, []);

  // A legal move, on the UI thread: swap tile and gap, then glide from where the
  // tile is shown now (including any drag) straight into its new cell.
  const commit = (ux, uy) => {
    "worklet";
    const d = dirNow();
    if (d.dx !== ux || d.dy !== uy) {
      // The gap moved away mid-drag (another finger): glide back instead.
      drag.set(settle(0));
      return;
    }
    const from = slot.value;
    const to = gap.value;
    x.set(x.value + drag.value * ux);
    y.set(y.value + drag.value * uy);
    drag.set(0);
    slot.set(to);
    gap.set(from);
    pending.set(pending.value + 1);
    x.set(settle((to % size) * cell));
    y.set(settle(Math.floor(to / size) * cell));
    scheduleOnRN(report, from, to);
  };

  const tapped = () => {
    "worklet";
    press.set(withSequence(withTiming(0.94, { duration: 70 }), withTiming(1, { duration: 120 })));
    const d = dirNow();
    if (d.dx === 0 && d.dy === 0) scheduleOnRN(ask, slot.value);
    else commit(d.dx, d.dy);
  };

  const pan = usePanGesture({
    // Start tracking almost at once, so the tile stays glued to the finger.
    minDistance: 1,
    onActivate: () => {
      "worklet";
      way.set(dirNow());
    },
    onUpdate: (e) => {
      "worklet";
      const { dx: ux, dy: uy } = way.value;
      if (ux === 0 && uy === 0) return;
      const along = e.translationX * ux + e.translationY * uy;
      drag.set(Math.max(0, Math.min(cell, along)));
    },
    onDeactivate: (e) => {
      "worklet";
      // A wobbly tap wakes the drag tracker first: still count it as a tap.
      if (Math.abs(e.translationX) < TAP_SLOP && Math.abs(e.translationY) < TAP_SLOP) {
        drag.set(0);
        tapped();
        return;
      }
      const { dx: ux, dy: uy } = way.value;
      if (ux === 0 && uy === 0) {
        drag.set(0);
        return;
      }
      const speed = e.velocityX * ux + e.velocityY * uy;
      // A quarter of the way, or a light flick toward the gap, is enough.
      if (drag.value > cell * 0.25 || (speed > 250 && drag.value > 2)) commit(ux, uy);
      else drag.set(settle(0));
    },
  });
  const tap = useTapGesture({
    onActivate: () => {
      "worklet";
      tapped();
    },
  });
  // A drag wins over a tap, so sliding never also counts as a tap.
  const gesture = useExclusiveGestures(pan, tap);

  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.value + drag.value * way.value.dx },
      { translateY: y.value + drag.value * way.value.dy },
      { scale: press.value },
    ],
  }));

  // Where this piece of the picture lives in the solved image.
  const homeC = id % size;
  const homeR = Math.floor(id / size);
  const badge = Math.max(18, Math.min(24, tile * 0.3));

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View
        accessibilityRole="button"
        accessibilityLabel={`Tile ${id + 1}`}
        style={[{ position: "absolute", width: tile, height: tile }, style]}
      >
        <View
          style={{
            width: tile,
            height: tile,
            borderRadius: Math.min(14, tile * 0.18),
            overflow: "hidden",
          }}
        >
          <View style={{ position: "absolute", left: -homeC * cell, top: -homeR * cell }}>
            <PuzzleArt variant={variant} size={inner} />
          </View>
          {showNumber && (
            <View
              style={{ minWidth: badge, height: badge, borderRadius: badge / 2 }}
              className="absolute left-1 top-1 items-center justify-center bg-white/90 px-1"
            >
              <Text style={{ fontSize: badge * 0.48 }} className="font-body-black text-ink">
                {id + 1}
              </Text>
            </View>
          )}
        </View>
      </Animated.View>
    </GestureDetector>
  );
}

/**
 * An N×N sliding picture board (N from the board's length). Tap a tile or drag
 * it into the gap; tiles glide to their cells. `onTap(index)` returns false when
 * it refuses a move, so a tile that started sliding glides back; when `solved`, the whole picture
 * fades in with the mascot alive.
 */
// `dark`: a glass frame for night-stage screens.
export default function SlidingBoard({
  board,
  variant,
  boardSize,
  showNumbers,
  solved,
  onTap,
  dark = false,
}) {
  const size = sizeOf(board);
  const inner = boardSize - 2 * PAD;
  const tile = (inner - GAP * (size - 1)) / size;
  const blank = blankOf(size);
  const gapAt = board.indexOf(blank);
  // The live layout on the UI thread (see Tile): the gap, whether moves are
  // closed, and how many gesture moves React hasn't answered yet.
  const gap = useSharedValue(gapAt);
  const locked = useSharedValue(solved);
  const pending = useSharedValue(0);
  useEffect(() => {
    if (pending.get() === 0) gap.set(gapAt);
  }, [gapAt, gap, pending]);
  useEffect(() => {
    locked.set(solved);
  }, [solved, locked]);

  return (
    <Animated.View entering={ZoomIn}>
      <View
        style={{
          width: boardSize,
          height: boardSize,
          padding: PAD,
          borderRadius: 26,
          backgroundColor: dark ? "rgba(255,255,255,0.08)" : "rgba(255,255,255,0.6)",
          borderWidth: dark ? 1.5 : 2,
          borderColor: dark ? "rgba(255,255,255,0.18)" : "#FFFFFF",
        }}
      >
        <View style={{ flex: 1 }}>
          {board.map((id, index) => {
            if (id === blank) return null;
            return (
              <Tile
                key={id}
                id={id}
                index={index}
                size={size}
                tile={tile}
                variant={variant}
                inner={inner}
                showNumber={showNumbers && !solved}
                onMove={onTap}
                gap={gap}
                locked={locked}
                pending={pending}
              />
            );
          })}
          {solved && (
            <Animated.View
              entering={FadeIn.duration(500)}
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                borderRadius: 16,
                overflow: "hidden",
              }}
            >
              <PuzzleArt variant={variant} size={inner} animated mood="cheer" />
            </Animated.View>
          )}
        </View>
      </View>
    </Animated.View>
  );
}
