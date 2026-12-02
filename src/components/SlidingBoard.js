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

/**
 * One picture tile. Tap it, or drag it toward the gap: it follows the finger
 * along that one direction (never past the gap), and slides in once dragged
 * a quarter of the way or flicked; otherwise it springs back.
 * `dx`/`dy` point toward the gap when this tile is next to it (else both 0).
 */
function Tile({ id, index, size, tile, variant, inner, showNumber, onMove, dx, dy }) {
  const cell = tile + GAP;
  const x = useSharedValue((index % size) * cell);
  const y = useSharedValue(Math.floor(index / size) * cell);
  const drag = useSharedValue(0); // how far the finger has pulled it toward the gap
  const press = useSharedValue(1);
  // Where the tile belongs now and which way it may slide. Gestures read these
  // shared values, never props: a gesture can keep its first callbacks, and a
  // stale direction let a tile be dragged over its neighbour.
  const home = useSharedValue({ x: (index % size) * cell, y: Math.floor(index / size) * cell });
  const dir = useSharedValue({ dx, dy });
  const moveRef = useRef(onMove);

  useEffect(() => {
    const hx = (index % size) * cell;
    const hy = Math.floor(index / size) * cell;
    home.set({ x: hx, y: hy });
    x.set(settle(hx));
    y.set(settle(hy));
  }, [index, size, cell, x, y, home]);
  useEffect(() => {
    dir.set({ dx, dy });
  }, [dx, dy, dir]);
  useEffect(() => {
    moveRef.current = onMove;
  }, [onMove]);

  // Ask the board to move this tile, then settle onto whichever cell it now
  // owns: its new one if the move happened, its old one if it was refused.
  const fire = useCallback(() => {
    moveRef.current?.();
    setTimeout(() => {
      x.set(settle(home.get().x));
      y.set(settle(home.get().y));
    }, 0);
  }, [home, x, y]);

  const pan = usePanGesture({
    // Start tracking almost at once, so the tile stays glued to the finger.
    minDistance: 1,
    onUpdate: (e) => {
      "worklet";
      const { dx: ux, dy: uy } = dir.value;
      if (ux === 0 && uy === 0) return;
      const along = e.translationX * ux + e.translationY * uy;
      drag.set(Math.max(0, Math.min(cell, along)));
    },
    onDeactivate: (e) => {
      "worklet";
      const { dx: ux, dy: uy } = dir.value;
      if (ux === 0 && uy === 0) {
        drag.set(0);
        return;
      }
      const speed = e.velocityX * ux + e.velocityY * uy;
      // A quarter of the way, or a light flick toward the gap, is enough.
      if (drag.value > cell * 0.25 || (speed > 250 && drag.value > 2)) {
        // Keep the tile where the finger left it; the board update springs it home.
        x.set(x.value + drag.value * ux);
        y.set(y.value + drag.value * uy);
        drag.set(0);
        scheduleOnRN(fire);
      } else {
        drag.set(settle(0));
      }
    },
  });
  const tap = useTapGesture({
    onActivate: () => {
      "worklet";
      // A quick pulse for taps only; drags never change the tile's size.
      press.set(withSequence(withTiming(0.94, { duration: 70 }), withTiming(1, { duration: 120 })));
      scheduleOnRN(fire);
    },
  });
  // A drag wins over a tap, so sliding never also counts as a tap.
  const gesture = useExclusiveGestures(pan, tap);

  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.value + drag.value * dir.value.dx },
      { translateY: y.value + drag.value * dir.value.dy },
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
 * it into the gap; tiles spring to their cells; when `solved`, the whole picture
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
  const gapX = gapAt % size;
  const gapY = Math.floor(gapAt / size);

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
            // Tiles touching the gap can be dragged toward it (not once solved).
            const tx = index % size;
            const ty = Math.floor(index / size);
            const nextToGap = !solved && Math.abs(tx - gapX) + Math.abs(ty - gapY) === 1;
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
                onMove={() => onTap(index)}
                dx={nextToGap ? gapX - tx : 0}
                dy={nextToGap ? gapY - ty : 0}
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
