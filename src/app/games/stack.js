import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useFrameCallback,
  useSharedValue,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import Svg, { Rect } from "react-native-svg";

import { ChallengeResult } from "../../components/Challenge";
import GameOverModal from "../../components/GameOverModal";
import Mascot from "../../components/Mascot";
import ScorePopup from "../../components/ScorePopup";
import GameStage from "../../components/stage/GameStage";
import { CardText, StartCard } from "../../components/stage/StageCard";
import { StageHeader } from "../../components/stage/StageHud";
import { getGame } from "../../games/registry";
import { STACK_DEFAULTS } from "../../games/stack/levels";
import { colorFor, dropBlock, scoreFor, speedFor } from "../../games/stack/logic";
import useChallenge from "../../games/useChallenge";
import { haptic } from "../../lib/haptics";
import { settle } from "../../lib/motion";
import { popFor, sfx } from "../../lib/sound";
import { useGameStore } from "../../store/useGameStore";
import { cardShadow, display } from "../../theme";

const GAME = getGame("stack");
const BH = 30; // block height
const GLOOP = 52;

let pieceId = 0;
let popupId = 0;

/** A glossy slab: lit top edge, darker underside, a sheen and a soft glow in its colour. */
function Slab({ width, level }) {
  const c = colorFor(level);
  return (
    <View
      style={{
        width,
        height: BH,
        borderRadius: 8,
        backgroundColor: c.face,
        shadowColor: c.face,
        shadowOpacity: 0.55,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 0 },
        elevation: 5,
      }}
    >
      <View style={{ flex: 1, borderRadius: 8, overflow: "hidden" }}>
        <LinearGradient colors={[c.top, c.face]} style={{ height: 12 }} />
        <View
          style={{
            position: "absolute",
            top: 3,
            left: 8,
            right: 8,
            height: 2,
            borderRadius: 1,
            backgroundColor: "rgba(255,255,255,0.55)",
          }}
        />
        <View
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            height: 6,
            backgroundColor: c.side,
          }}
        />
      </View>
    </View>
  );
}

// A fixed skyline (fractions of the width): [x, width, height px].
const TOWERS = [
  [0, 0.12, 120],
  [0.1, 0.09, 170],
  [0.2, 0.13, 95],
  [0.33, 0.08, 140],
  [0.4, 0.1, 75],
  [0.6, 0.11, 130],
  [0.7, 0.08, 185],
  [0.79, 0.12, 105],
  [0.9, 0.1, 150],
];
const SKY_H = 190;

/** Night city behind the base: dark towers with a few lit windows, on a glowing ground line. */
function Skyline({ width, top, depth }) {
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: 0, top: top - SKY_H, width }}>
      <Svg width={width} height={SKY_H + depth}>
        {TOWERS.map(([fx, fw, h], i) => {
          const x = fx * width;
          const w = fw * width;
          const windows = [];
          for (let wy = SKY_H - h + 10; wy < SKY_H - 12; wy += 16) {
            for (let wx = x + 6; wx < x + w - 8; wx += 11) {
              // A deterministic scatter of lit windows.
              if ((Math.round(wx) * 7 + Math.round(wy) * 13 + i) % 5 === 0) {
                windows.push(
                  <Rect
                    key={`${wx}-${wy}`}
                    x={wx}
                    y={wy}
                    width={4}
                    height={6}
                    rx={1}
                    fill="#FFD98C"
                    opacity={0.55}
                  />,
                );
              }
            }
          }
          return [
            <Rect
              key={`t${i}`}
              x={x}
              y={SKY_H - h}
              width={w}
              height={h}
              rx={3}
              fill="#2A2160"
              opacity={0.85}
            />,
            ...windows,
          ];
        })}
        <Rect x={0} y={SKY_H} width={width} height={depth} fill="#120E30" />
        <Rect x={0} y={SKY_H} width={width} height={2} fill="#B18CFF" opacity={0.6} />
      </Svg>
    </View>
  );
}

/** The sliced-off overhang: drops, spins away and fades. */
function FallingPiece({ piece, top }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withTiming(1, { duration: 900, easing: Easing.in(Easing.quad) }));
  }, [t]);
  const style = useAnimatedStyle(() => ({
    opacity: 1 - t.value * 0.9,
    transform: [
      { translateX: piece.dir * 40 * t.value },
      { translateY: 420 * t.value },
      { rotate: `${piece.dir * 70 * t.value}deg` },
    ],
  }));
  return (
    <Animated.View style={[{ position: "absolute", left: piece.x, top }, style]}>
      <Slab width={piece.w} level={piece.level} />
    </Animated.View>
  );
}

function MovingBlock({ sim, top, level }) {
  const style = useAnimatedStyle(() => ({
    width: sim.value.w,
    transform: [{ translateX: sim.value.x }],
  }));
  return (
    <Animated.View style={[{ position: "absolute", left: 0, top }, style]}>
      <Slab width="100%" level={level} />
    </Animated.View>
  );
}

const METRIC_UNITS = {
  height: "blocks",
  perfects: "perfects",
  perfectRun: "in a row",
  score: "pts",
};

// Remount per level so every level starts from a clean slate.
export default function StackTowerScreen() {
  const { level } = useLocalSearchParams();
  return <StackTower key={level ?? "endless"} />;
}

function StackTower() {
  const best = useGameStore((s) => s.best[GAME.id]);
  const recordGame = useGameStore((s) => s.recordGame);
  const challenge = useChallenge(GAME.id);
  const cfg = { ...STACK_DEFAULTS, ...(challenge.level?.config ?? {}) };

  const [phase, setPhase] = useState("ready"); // ready | playing | over
  const [field, setField] = useState({ w: 350, h: 560 });
  const [tower, setTower] = useState([]); // [{ level, x, w }]
  const [pieces, setPieces] = useState([]); // falling slices
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [mood, setMood] = useState("happy");
  const [popups, setPopups] = useState([]);
  const [result, setResult] = useState(null);

  const run = useRef({ height: 0, perfects: 0, bestRun: 0 });
  const busy = useRef(false);

  const baseW = Math.min(field.w * 0.6, 210) * cfg.baseScale;
  const baseY = field.h - 70; // top of the base block
  const topOf = (level) => baseY - level * BH;
  const rowsVisible = Math.floor((field.h * 0.5) / BH);

  // UI-thread state for the sliding block.
  const sim = useSharedValue({ running: false, x: 0, w: 100, dir: 1, speed: 200, max: 250 });
  const cam = useSharedValue(0);
  const hop = useSharedValue(0);
  const gx = useSharedValue(field.w / 2);
  const flash = useSharedValue(0);
  const pausedRef = useRef(false); // "Leave the game?" is open

  const loop = useFrameCallback((frame) => {
    const dt = Math.min(0.05, (frame.timeSincePreviousFrame ?? 16) / 1000);
    sim.modify((s) => {
      "worklet";
      if (!s.running) return s;
      s.x += s.dir * s.speed * dt;
      if (s.x > s.max) {
        s.x = s.max;
        s.dir = -1;
      } else if (s.x < 0) {
        s.x = 0;
        s.dir = 1;
      }
      return s;
    });
  }, false);

  const level = tower.length; // level the moving block is on
  const top = tower[tower.length - 1];
  // Rex shrinks to fit a narrow tower top instead of spilling over it.
  const buddy = top ? Math.round(Math.max(30, Math.min(GLOOP, top.w * 0.9))) : GLOOP;

  // Rex rides the top block; camera keeps the top of the tower in view.
  useEffect(() => {
    if (!top) return;
    gx.set(settle(top.x + top.w / 2 - buddy / 2));
    cam.set(settle(Math.max(0, (tower.length - rowsVisible) * BH)));
  }, [top, buddy, tower.length, rowsVisible, gx, cam]);

  const addPopup = useCallback(
    (text, color) => {
      const id = ++popupId;
      setPopups((p) => [...p, { id, x: field.w / 2, y: field.h * 0.32, text, color }]);
      setTimeout(() => setPopups((p) => p.filter((q) => q.id !== id)), 700);
    },
    [field.w, field.h],
  );

  /** Puts a fresh block on `lvl`, entering from alternating sides. */
  const launch = useCallback(
    (lvl, width) => {
      const fromLeft = lvl % 2 === 1;
      const max = field.w - width;
      sim.set({
        running: true,
        x: fromLeft ? 0 : max,
        w: width,
        dir: fromLeft ? 1 : -1,
        speed: speedFor(lvl) * cfg.speedScale,
        max,
      });
    },
    [cfg.speedScale, field.w, sim],
  );

  const start = () => {
    run.current = { height: 0, perfects: 0, bestRun: 0 };
    const base = { level: 0, x: (field.w - baseW) / 2, w: baseW };
    setTower([base]);
    setPieces([]);
    setPopups([]);
    setScore(0);
    setStreak(0);
    setMood("happy");
    setResult(null);
    cam.set(0);
    gx.set(base.x + base.w / 2 - GLOOP / 2);
    busy.current = false;
    launch(1, baseW);
    setPhase("playing");
    loop.setActive(true);
    sfx("go");
  };

  const finish = useCallback(() => {
    loop.setActive(false);
    setPhase("over");
    haptic.heavy();
    const r = run.current;
    const records = {
      stackHeight: r.height,
      stackPerfectRun: r.bestRun,
      stackPerfects: r.perfects,
    };
    if (challenge.level) {
      const res = challenge.complete(
        {
          height: r.height,
          perfects: r.perfects,
          perfectRun: r.bestRun,
          score: scoreFor(r.height, r.perfects),
        },
        records,
      );
      setResult({ ...res, challenge: true });
      return;
    }
    const outcome = recordGame(GAME.id, scoreFor(r.height, r.perfects), {
      xp: 10 + r.height,
      records,
    });
    setResult({ ...outcome, height: r.height, bestRun: r.bestRun });
  }, [challenge, loop, recordGame]);

  // "Leave the game?" stops the sliding block until you stay.
  const onExitAsk = useCallback(
    (asking) => {
      if (phase !== "playing") return;
      pausedRef.current = asking;
      loop.setActive(!asking);
    },
    [loop, phase],
  );

  const drop = () => {
    if (phase !== "playing" || busy.current || pausedRef.current || !top) return;
    const s = sim.get();
    const moving = { x: s.x, w: s.w };
    const res = dropBlock(top, moving, streak, cfg.grow ? baseW : 0);
    const r = run.current;

    if (res.miss) {
      busy.current = true;
      sim.modify((v) => {
        "worklet";
        v.running = false;
        return v;
      });
      setPieces((p) => [
        ...p,
        { id: ++pieceId, level, x: moving.x, w: moving.w, dir: moving.x < top.x ? -1 : 1 },
      ]);
      setMood("wow");
      haptic.error();
      sfx("wrong");
      setTimeout(finish, 1000);
      return;
    }

    const placed = { level, ...res.placed };
    setTower((t) => [...t, placed]);
    r.height = level;

    hop.set(withSequence(withTiming(1, { duration: 120 }), settle(0)));
    if (res.perfect) {
      r.perfects++;
      r.bestRun = Math.max(r.bestRun, res.streak);
      setMood("cheer");
      flash.set(withSequence(withTiming(1, { duration: 60 }), withTiming(0, { duration: 420 })));
      haptic.success();
      sfx(res.grew ? "levelup" : popFor(Math.min(4, res.streak)));
      addPopup(
        res.grew ? "PERFECT · GROW!" : res.streak > 1 ? `PERFECT ×${res.streak}` : "PERFECT!",
        "#B18CFF",
      );
    } else {
      setPieces((p) => [
        ...p,
        { id: ++pieceId, level, ...res.cut, dir: res.cut.x < placed.x ? -1 : 1 },
      ]);
      // A big slice makes Rex nervous.
      setMood(res.cut.w > placed.w * 0.5 ? "wow" : "happy");
      haptic.tap();
      sfx("land");
      setTimeout(() => sfx("flip"), 40);
    }
    setStreak(res.streak);
    setScore(scoreFor(r.height, r.perfects));
    launch(level + 1, placed.w);
  };

  // Drop old falling pieces once they're off screen.
  useEffect(() => {
    if (!pieces.length) return undefined;
    const id = setTimeout(() => setPieces((p) => p.slice(-4)), 1000);
    return () => clearTimeout(id);
  }, [pieces]);

  const worldStyle = useAnimatedStyle(() => ({ transform: [{ translateY: cam.value }] }));
  const gloopStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: gx.value }, { translateY: -14 * hop.value }],
  }));
  const flashStyle = useAnimatedStyle(() => ({ opacity: flash.value * 0.35 }));

  // Only render the blocks near the top; the rest are below the screen.
  const visible = tower.slice(-rowsVisible - 4);

  return (
    <GameStage theme={GAME.id} confirmExit={phase !== "ready"} onExitAsk={onExitAsk}>
      <StageHeader
        title={challenge.level ? `Level ${challenge.n}` : GAME.title}
        value={score}
        best={challenge.level ? challenge.bestLabel : best}
      />
      {streak > 1 && phase === "playing" && (
        <Animated.View
          key={streak}
          entering={FadeIn.duration(220)}
          style={{ position: "absolute", top: 150, alignSelf: "center", zIndex: 5 }}
          pointerEvents="none"
        >
          <View className="flex-row items-center rounded-full bg-[#B18CFF] px-3 py-1">
            <Ionicons name="flame" size={12} color="#1A1A40" />
            <Text className="ml-1 font-body-black text-xs text-ink">Perfect ×{streak}</Text>
          </View>
        </Animated.View>
      )}

      <View
        style={{ flex: 1, marginTop: 6, overflow: "hidden" }}
        onLayout={(e) =>
          setField({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })
        }
        onStartShouldSetResponder={() => phase === "playing"}
        onResponderGrant={drop}
        accessibilityRole="button"
        accessibilityLabel="Drop block"
      >
        <Text
          pointerEvents="none"
          style={[
            display(120),
            { position: "absolute", top: 0, alignSelf: "center", color: "rgba(255,255,255,0.12)" },
          ]}
        >
          {Math.max(0, tower.length - 1)}
        </Text>

        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, worldStyle]}>
          <Skyline width={field.w} top={baseY + BH} depth={field.h} />
          {visible.map((b) => (
            <View key={b.level} style={{ position: "absolute", left: b.x, top: topOf(b.level) }}>
              <Slab width={b.w} level={b.level} />
            </View>
          ))}
          {/* Rex sits behind the sliding block, so a narrow block is never hidden by him. */}
          {top && (
            <Animated.View
              style={[
                { position: "absolute", left: 0, top: topOf(top.level) - buddy * 1.1 + 4 },
                gloopStyle,
              ]}
            >
              <Mascot variant={GAME.mascot} size={buddy} mood={mood} />
            </Animated.View>
          )}
          {phase === "playing" && <MovingBlock sim={sim} top={topOf(level)} level={level} />}
          {pieces.map((p) => (
            <FallingPiece key={p.id} piece={p} top={topOf(p.level)} />
          ))}
        </Animated.View>

        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: "#B18CFF" }, flashStyle]}
        />
        {popups.map((p) => (
          <ScorePopup key={p.id} {...p} textColor="#FFFFFF" />
        ))}

        {phase === "playing" && tower.length <= 1 && (
          <Animated.View
            entering={FadeIn.delay(300)}
            exiting={FadeOut}
            pointerEvents="none"
            style={{ position: "absolute", bottom: 14, alignSelf: "center" }}
          >
            <View
              style={cardShadow}
              className="flex-row items-center rounded-full bg-white px-4 py-2"
            >
              <Ionicons name="hand-left" size={15} color="#1A1A40" />
              <Text className="ml-1.5 font-body-bold text-sm text-ink">Tap to drop the block</Text>
            </View>
          </Animated.View>
        )}
      </View>

      {phase === "ready" && (
        <StartCard
          theme={GAME.id}
          gameId={GAME.id}
          mascot={GAME.mascot}
          title="Stack Tower"
          challenge={challenge}
          onStart={start}
          startLabel="Start stacking"
          startIcon="layers"
        >
          <CardText>
            Tap to drop each sliding block onto the tower.{"\n"}Overhangs get sliced off, so line
            them up. 3 perfects in a row grows your block back.
          </CardText>
        </StartCard>
      )}
      {phase === "over" && result?.challenge && (
        <ChallengeResult
          game={GAME}
          challenge={challenge}
          result={result}
          unit={METRIC_UNITS[challenge.level.metric]}
        />
      )}
      {phase === "over" && result && !result.challenge && (
        <GameOverModal
          title="Toppled!"
          game={GAME}
          score={score}
          best={best}
          result={result}
          onPlayAgain={start}
          extra={
            <Text className="mt-2 font-body-semi text-sm text-ink-mute">
              Height {result.height} · best perfect run {result.bestRun}
            </Text>
          }
        />
      )}
    </GameStage>
  );
}
