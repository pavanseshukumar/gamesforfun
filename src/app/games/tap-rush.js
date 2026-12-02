import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  FadeIn,
  FadeInDown,
  FadeOut,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
  ZoomIn,
  ZoomOut,
} from "react-native-reanimated";
import Svg, {
  Circle,
  Defs,
  Ellipse,
  LinearGradient as SvgGradient,
  RadialGradient,
  Rect,
  Stop,
} from "react-native-svg";

import { ChallengeGoal, ChallengeResult, LevelsButton } from "../../components/Challenge";
import GameOverModal from "../../components/GameOverModal";
import { PrimaryButton } from "../../components/Buttons";
import Grump from "../../components/Grump";
import Mascot from "../../components/Mascot";
import GameStage from "../../components/stage/GameStage";
import { StageBar, StageHeader } from "../../components/stage/StageHud";
import { getGame } from "../../games/registry";
import { TAP_RUSH_DEFAULTS } from "../../games/tapRush/levels";
import {
  CLOCK_BONUS_MS,
  driftFor,
  FRENZY_MS,
  GRUMP_PENALTY_MS,
  multiplierFor,
  pickKind,
  placeOrb,
  pointsFor,
} from "../../games/tapRush/logic";
import useChallenge from "../../games/useChallenge";
import { haptic } from "../../lib/haptics";
import { DURATION as MOTION, settle } from "../../lib/motion";
import { popFor, sfx } from "../../lib/sound";
import { useGameStore } from "../../store/useGameStore";
import { cardShadow, display } from "../../theme";

const GAME = getGame("tap-rush");
const METRIC_UNITS = { score: "pts", combo: "combo", hits: "hits" };
const ORB_COLORS = [
  ["#FFB08A", "#FF4D4D"],
  ["#FFB3DA", "#FF3D8B"],
  ["#A9CBFF", "#3F6DFF"],
  ["#B6F07F", "#1FBF7A"],
  ["#DCC6FF", "#8A5CFF"],
];
const GOLD = ["#FFF6A8", "#FFB800"];
const CLOCK = ["#C6F1FF", "#2FA8E0"];
const RAINBOW = ["#FF8A5B", "#FFD84D", "#5DD39E", "#5B8CFF", "#B26BFF"];
// Countdown arc and glow per kind (light enough to read on the night stage).
const RING = { golden: "#FFD84D", grump: "#FF5C7A", clock: "#7FD8FF", frenzy: "#E3B8FF" };
const STROKE = 4;
const SPARKS = [0, 1, 2, 3, 4, 5, 6, 7];
const ICONS = { golden: "star", clock: "time", frenzy: "sparkles" };

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

let targetId = 0;

const fillFor = (kind, colors) =>
  kind === "golden" ? GOLD : kind === "clock" ? CLOCK : kind === "frenzy" ? RAINBOW : colors;

/** A glossy ball: a gradient body, soft shading and a specular highlight. */
function Sphere({ size, colors, uid, icon }) {
  const r = size / 2;
  const hx = r * 0.66;
  const hy = r * 0.5;
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        <Defs>
          <SvgGradient id={`body${uid}`} x1="0.2" y1="0" x2="0.8" y2="1">
            {colors.map((c, i) => (
              <Stop key={c} offset={i / (colors.length - 1)} stopColor={c} />
            ))}
          </SvgGradient>
          <RadialGradient id={`shade${uid}`} cx="38%" cy="32%" r="72%" fx="38%" fy="32%">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.5" />
            <Stop offset="0.45" stopColor="#FFFFFF" stopOpacity="0" />
            <Stop offset="0.82" stopColor="#1A0B3D" stopOpacity="0.1" />
            <Stop offset="1" stopColor="#1A0B3D" stopOpacity="0.32" />
          </RadialGradient>
        </Defs>
        <Circle cx={r} cy={r} r={r} fill={`url(#body${uid})`} />
        <Circle cx={r} cy={r} r={r} fill={`url(#shade${uid})`} />
        <Ellipse
          cx={hx}
          cy={hy}
          rx={r * 0.3}
          ry={r * 0.15}
          fill="#FFFFFF"
          opacity={0.75}
          transform={`rotate(-32 ${hx} ${hy})`}
        />
      </Svg>
      {icon && (
        <View style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center" }]}>
          <Ionicons name={icon} size={size * 0.42} color="#FFFFFF" />
        </View>
      )}
    </View>
  );
}

/**
 * A popped orb stays mounted (puffing out, untouchable) until the finger lifts:
 * unmounting the view that holds the touch makes Android drop the touch's end,
 * and the responder system then swallows the next tap.
 */
function Orb({ target, onHit, onRelease }) {
  const life = useSharedValue(0);
  const drift = useSharedValue(0);
  const pop = useSharedValue(0);

  useEffect(() => {
    if (target.popped) pop.set(withTiming(1, { duration: 140, easing: Easing.out(Easing.cubic) }));
  }, [pop, target.popped]);
  const popStyle = useAnimatedStyle(() => ({
    opacity: 1 - pop.value,
    transform: [{ scale: 1 + pop.value * 0.25 }],
  }));

  useEffect(() => {
    life.set(withTiming(1, { duration: target.life, easing: Easing.linear }));
    drift.set(withTiming(1, { duration: target.life, easing: Easing.linear }));
    return () => {
      cancelAnimation(life);
      cancelAnimation(drift);
    };
  }, [life, drift, target.life]);

  const { id, size, x, y, kind, colors } = target;
  const c = size / 2;
  const rr = c - STROKE / 2 - 1;
  const circ = 2 * Math.PI * rr;
  // The arc empties as the orb's time runs out.
  const arcProps = useAnimatedProps(() => ({ strokeDashoffset: circ * life.value }));
  const moveStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: target.dx * drift.value }, { translateY: target.dy * drift.value }],
  }));

  const ring = RING[kind] ?? colors[0];
  const inner = size * 0.64;
  const grump = kind === "grump";
  return (
    <Animated.View
      style={[
        { position: "absolute", left: x - c, top: y - c, width: size, height: size },
        moveStyle,
      ]}
    >
      <Animated.View
        entering={ZoomIn.duration(180)}
        exiting={ZoomOut.duration(140)}
        style={{ flex: 1 }}
      >
        <Animated.View style={[{ flex: 1 }, popStyle]}>
          <Svg width={size} height={size} style={StyleSheet.absoluteFill} pointerEvents="none">
            <Defs>
              <RadialGradient id={`glow${id}`} cx="50%" cy="50%" r="50%">
                <Stop offset="0.35" stopColor={ring} stopOpacity="0.4" />
                <Stop offset="1" stopColor={ring} stopOpacity="0" />
              </RadialGradient>
            </Defs>
            <Circle cx={c} cy={c} r={c} fill={`url(#glow${id})`} />
            <Circle
              cx={c}
              cy={c}
              r={rr}
              fill="none"
              stroke={grump ? ring : "rgba(255,255,255,0.14)"}
              strokeWidth={STROKE}
              strokeDasharray={grump ? "5 7" : undefined}
              opacity={grump ? 0.8 : 1}
            />
            {!grump && (
              <AnimatedCircle
                cx={c}
                cy={c}
                r={rr}
                fill="none"
                stroke={ring}
                strokeWidth={STROKE}
                strokeLinecap="round"
                strokeDasharray={`${circ} ${circ}`}
                animatedProps={arcProps}
                transform={`rotate(-90 ${c} ${c})`}
              />
            )}
          </Svg>
          {/* Raw responder: registers on touch-down, with no press delay. */}
          <View
            onStartShouldSetResponder={() => !target.popped}
            onResponderGrant={() => onHit(target)}
            onResponderRelease={() => onRelease(target.id)}
            onResponderTerminate={() => onRelease(target.id)}
            hitSlop={10}
            style={{
              position: "absolute",
              left: (size - inner) / 2,
              top: (size - inner) / 2,
              width: inner,
              height: inner,
            }}
          >
            {grump ? (
              <Grump size={inner} />
            ) : (
              <Sphere size={inner} colors={fillFor(kind, colors)} uid={id} icon={ICONS[kind]} />
            )}
          </View>
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

function Spark({ t, angle, color, dist }) {
  const style = useAnimatedStyle(() => ({
    opacity: 1 - t.value,
    transform: [
      { translateX: Math.cos(angle) * dist * t.value },
      { translateY: Math.sin(angle) * dist * t.value },
      { scale: 1 - 0.7 * t.value },
    ],
  }));
  return (
    <Animated.View
      style={[
        {
          position: "absolute",
          left: -4,
          top: -4,
          width: 8,
          height: 8,
          borderRadius: 4,
          backgroundColor: color,
        },
        style,
      ]}
    />
  );
}

/** Hit feedback: a ring, a spray of sparks and the points rising. Lives ~700ms. */
function Burst({ x, y, text, color }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withTiming(1, { duration: 650, easing: Easing.out(Easing.cubic) }));
  }, [t]);
  const ringStyle = useAnimatedStyle(() => ({
    opacity: 0.9 * (1 - t.value),
    transform: [{ scale: 0.3 + t.value * 1.1 }],
  }));
  const textStyle = useAnimatedStyle(() => ({
    opacity: t.value < 0.55 ? 1 : (1 - t.value) / 0.45,
    transform: [{ translateY: -54 * t.value }],
  }));
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: x, top: y }}>
      <Animated.View
        style={[
          {
            position: "absolute",
            left: -45,
            top: -45,
            width: 90,
            height: 90,
            borderRadius: 45,
            borderWidth: 3,
            borderColor: color,
          },
          ringStyle,
        ]}
      />
      {SPARKS.map((i) => (
        <Spark
          key={i}
          t={t}
          angle={(i / SPARKS.length) * Math.PI * 2 + 0.3}
          dist={i % 2 ? 46 : 60}
          color={color}
        />
      ))}
      <Animated.View
        style={[
          { position: "absolute", left: -60, top: -30, width: 120, alignItems: "center" },
          textStyle,
        ]}
      >
        <Text
          style={[
            display(text.length > 3 ? 24 : 30),
            {
              color: "#FFFFFF",
              textShadowColor: color,
              textShadowRadius: 12,
              textShadowOffset: { width: 0, height: 0 },
            },
          ]}
        >
          {text}
        </Text>
      </Animated.View>
    </View>
  );
}

/** Frenzy: a pink glow rising from the bottom of the stage. */
function FrenzyGlow({ glow }) {
  const style = useAnimatedStyle(() => ({ opacity: glow.value }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]}>
      <Svg width="100%" height="100%">
        <Defs>
          <RadialGradient id="stageFrenzy" cx="50%" cy="100%" r="90%">
            <Stop offset="0" stopColor="#FF5CC8" stopOpacity="0.38" />
            <Stop offset="1" stopColor="#7A5CFF" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#stageFrenzy)" />
      </Svg>
    </Animated.View>
  );
}

/** The combo count, with its multiplier once it climbs. */
function ComboBadge({ combo }) {
  const mult = multiplierFor(combo);
  return (
    <>
      <Ionicons name="flash" size={15} color={combo > 0 ? "#FFD84D" : "rgba(255,255,255,0.4)"} />
      <Text className="ml-0.5 font-body-black text-sm text-white">{combo}</Text>
      {mult > 1 && (
        <Animated.View key={mult} entering={FadeIn.duration(MOTION.base)}>
          <View className="ml-1 rounded-full bg-[#FFD84D] px-1.5">
            <Text className="font-body-black text-xs text-ink">×{mult}</Text>
          </View>
        </Animated.View>
      )}
    </>
  );
}

function Countdown({ value }) {
  return (
    <View pointerEvents="none" className="absolute inset-0 items-center justify-center">
      <Animated.Text
        key={value}
        entering={ZoomIn.duration(220)}
        exiting={FadeOut.duration(120)}
        style={[
          display(150),
          {
            color: "#FFFFFF",
            textShadowColor: "#FFB347",
            textShadowRadius: 24,
            textShadowOffset: { width: 0, height: 0 },
          },
        ]}
      >
        {value}
      </Animated.Text>
    </View>
  );
}

const LEGEND = [
  { kind: "golden", text: "Gold ×5" },
  { kind: "clock", text: "+3 seconds" },
  { kind: "frenzy", text: "Frenzy ×2" },
  { kind: "grump", text: "Skip Grumps" },
];

function StartPanel({ onPress, challenge, extras }) {
  const pulse = useSharedValue(1);
  useEffect(() => {
    pulse.set(withRepeat(withTiming(1.05, { duration: 700 }), -1, true));
  }, [pulse]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));
  return (
    <Animated.View
      entering={FadeInDown.duration(MOTION.slow)}
      style={{ width: "100%", maxWidth: 330 }}
    >
      <View style={{ alignItems: "center", zIndex: 1, marginBottom: -34 }}>
        <Mascot variant={GAME.mascot} size={110} mood="cheer" />
      </View>
      <View style={cardShadow} className="items-center rounded-[28px] bg-white px-5 pb-5 pt-9">
        <Text style={display(34)}>Ready?</Text>
        {challenge.level ? (
          <ChallengeGoal level={challenge.level} n={challenge.n} />
        ) : (
          <Text className="mt-1 text-center font-body-semi text-sm leading-5 text-ink-soft">
            Tap each orb before its ring runs out.{"\n"}5 in a row raises your multiplier.
          </Text>
        )}
        {extras && (
          <View className="mt-4 w-full flex-row flex-wrap" style={{ rowGap: 10 }}>
            {LEGEND.map(({ kind, text }) => (
              <View key={kind} className="w-1/2 flex-row items-center">
                {kind === "grump" ? (
                  <Grump size={26} />
                ) : (
                  <Sphere size={26} colors={fillFor(kind)} uid={`legend-${kind}`} />
                )}
                <Text className="ml-2 font-body-bold text-[13px] text-ink">{text}</Text>
              </View>
            ))}
          </View>
        )}
        <Animated.View style={[{ marginTop: 18 }, style]}>
          <PrimaryButton title="Tap to start" icon="flash" onPress={onPress} />
        </Animated.View>
        {!challenge.level && (
          <LevelsButton
            gameId={GAME.id}
            count={challenge.count}
            onPress={challenge.openLevels}
            style={{ marginTop: 10 }}
          />
        )}
      </View>
    </Animated.View>
  );
}

// Remount per level so every level starts from a clean slate.
export default function TapRushScreen() {
  const { level } = useLocalSearchParams();
  return <TapRush key={level ?? "endless"} />;
}

function TapRush() {
  const best = useGameStore((s) => s.best[GAME.id]);
  const recordGame = useGameStore((s) => s.recordGame);
  const challenge = useChallenge(GAME.id);
  // Memoised: the spawn loop restarts whenever its callbacks change.
  const levelConfig = challenge.level?.config;
  const cfg = useMemo(() => ({ ...TAP_RUSH_DEFAULTS, ...(levelConfig ?? {}) }), [levelConfig]);
  const DURATION = cfg.duration * 1000;

  const [phase, setPhase] = useState("ready"); // ready | countdown | playing | paused | over
  const [count, setCount] = useState(3);
  const [area, setArea] = useState(null);
  const [targets, setTargets] = useState([]);
  const [popups, setPopups] = useState([]);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [timeLeft, setTimeLeft] = useState(DURATION);
  const [frenzy, setFrenzy] = useState(false);
  const [result, setResult] = useState(null);

  const timers = useRef(new Set());
  const live = useRef(new Map()); // id → { x, y, size } of orbs on screen
  const startedAt = useRef(0);
  const endsAt = useRef(0); // clock orbs and grumps move this
  const frenzyUntil = useRef(0);
  const done = useRef(false);
  const stats = useRef({ score: 0, combo: 0, hits: 0, misses: 0, bestCombo: 0 });
  const bar = useSharedValue(1);
  const shake = useSharedValue(0);

  const later = useCallback((fn, ms) => {
    const id = setTimeout(() => {
      timers.current.delete(id);
      fn();
    }, ms);
    timers.current.add(id);
    return id;
  }, []);

  const clearTimers = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current.clear();
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const shakeField = useCallback(() => {
    shake.set(
      withSequence(
        withTiming(-6, { duration: 40 }),
        withTiming(6, { duration: 40 }),
        withTiming(0, { duration: 40 }),
      ),
    );
  }, [shake]);

  const breakCombo = useCallback(() => {
    stats.current.combo = 0;
    setCombo(0);
    shakeField();
  }, [shakeField]);

  const finish = useCallback(() => {
    if (done.current) return; // the clock and Sudden Death can both end a round
    done.current = true;
    clearTimers();
    live.current.clear();
    setTargets([]);
    setFrenzy(false);
    setPhase("over");
    haptic.heavy();
    const s = stats.current;
    if (challenge.level) {
      const res = challenge.complete(
        { score: s.score, combo: s.bestCombo, hits: s.hits },
        { rushCombo: s.bestCombo },
      );
      setResult({ ...res, challenge: true });
      return;
    }
    const outcome = recordGame(GAME.id, s.score, {
      xp: 10 + Math.floor(s.score / 2),
      records: { rushCombo: s.bestCombo },
    });
    setResult({ ...outcome, hits: s.hits, bestCombo: s.bestCombo });
  }, [challenge, clearTimers, recordGame]);

  /** A miss (empty tap or a faded orb): breaks the combo; ends Sudden Death. */
  const miss = useCallback(() => {
    stats.current.misses++;
    breakCombo();
    if (cfg.suddenDeath) later(finish, 250);
  }, [breakCombo, cfg.suddenDeath, finish, later]);

  const addPopup = useCallback(
    (x, y, text, color) => {
      const id = `p${++targetId}`;
      setPopups((p) => [...p, { id, x, y, text, color }]);
      later(() => setPopups((p) => p.filter((q) => q.id !== id)), 700);
    },
    [later],
  );

  const spawnOrb = useCallback(() => {
    if (live.current.size >= cfg.maxOnScreen) return;
    const elapsed = (Date.now() - startedAt.current) / 1000;
    const size = Math.max(64, 96 - elapsed * 1.1) * cfg.sizeScale;
    const life = Math.max(850, 1900 - elapsed * 35) * cfg.lifeScale;
    // Never on top of another orb, so a tap always means the orb you aimed at.
    const spot = placeOrb([...live.current.values()], size, area.w, area.h, Math.random);
    if (!spot) return;
    const kind = pickKind(elapsed, Math.random, cfg);
    const id = ++targetId;
    const { dx, dy } = driftFor(elapsed, spot.x, spot.y, size, area.w, area.h, Math.random);
    const target = {
      id,
      ...spot,
      dx,
      dy,
      size,
      // Grumps hang around a little longer, to tempt you.
      life: kind === "grump" ? life * 1.3 : life,
      kind,
      colors: ORB_COLORS[id % ORB_COLORS.length],
    };
    live.current.set(id, {
      x: spot.x + dx / 2,
      y: spot.y + dy / 2,
      size: size + Math.hypot(dx, dy),
    });
    setTargets((cur) => [...cur, target]);
    // A plain or golden orb that fades untapped is a miss; the others may fade.
    later(() => {
      if (!live.current.delete(id)) return;
      setTargets((list) => list.filter((t) => t.id !== id));
      if (kind === "orb" || kind === "golden") miss();
    }, target.life);
  }, [area, later, miss, cfg]);

  // Spawn loop: runs while playing, getting faster as the round goes on (and in a frenzy).
  useEffect(() => {
    if (phase !== "playing" || !area) return undefined;
    let id;
    const tick = () => {
      spawnOrb();
      const elapsed = (Date.now() - startedAt.current) / 1000;
      const gap = Math.max(330, 800 - elapsed * 16);
      id = setTimeout(tick, Date.now() < frenzyUntil.current ? gap * 0.6 : gap);
    };
    tick();
    return () => clearTimeout(id);
  }, [phase, area, spawnOrb]);

  // The clock: clock orbs add time and grumps take it, so the end moves.
  useEffect(() => {
    if (phase !== "playing") return undefined;
    const id = setInterval(() => {
      const left = Math.max(0, endsAt.current - Date.now());
      setTimeLeft(left);
      bar.set(withTiming(Math.min(1, left / DURATION), { duration: 100, easing: Easing.linear }));
      setFrenzy(Date.now() < frenzyUntil.current);
      if (left <= 0) finish();
    }, 100);
    return () => clearInterval(id);
  }, [phase, DURATION, bar, finish]);

  const startPlaying = useCallback(() => {
    startedAt.current = Date.now();
    endsAt.current = Date.now() + DURATION;
    frenzyUntil.current = 0;
    done.current = false;
    setPhase("playing");
    sfx("go");
    bar.set(1);
  }, [bar, DURATION]);

  const start = () => {
    clearTimers();
    live.current.clear();
    stats.current = { score: 0, combo: 0, hits: 0, misses: 0, bestCombo: 0 };
    setScore(0);
    setCombo(0);
    setTargets([]);
    setPopups([]);
    setResult(null);
    setFrenzy(false);
    setTimeLeft(DURATION);
    bar.set(1);
    countdown();
  };

  const countdown = useCallback(() => {
    setPhase("countdown");
    [3, 2, 1].forEach((n, i) =>
      later(() => {
        setCount(n);
        haptic.select();
        sfx("tick");
      }, i * 600),
    );
    later(startPlaying, 1800);
  }, [later, startPlaying]);

  // "Leave the game?" freezes the round: orbs clear, the clock stops, and
  // staying resumes with the same time left (a countdown starts over).
  const pausedFrom = useRef(null);
  const pausedAt = useRef(0);
  const phaseRef = useRef(phase);
  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);
  const onExitAsk = useCallback(
    (asking) => {
      if (asking) {
        const p = phaseRef.current;
        if (p !== "playing" && p !== "countdown") return;
        pausedFrom.current = p;
        pausedAt.current = Date.now();
        clearTimers();
        live.current.clear();
        setTargets([]);
        setPopups([]);
        setPhase("paused");
        return;
      }
      const from = pausedFrom.current;
      if (!from) return;
      pausedFrom.current = null;
      if (from === "countdown") {
        countdown();
        return;
      }
      const away = Date.now() - pausedAt.current;
      startedAt.current += away;
      endsAt.current += away;
      if (frenzyUntil.current) frenzyUntil.current += away;
      setPhase("playing");
    },
    [clearTimers, countdown],
  );

  const release = useCallback((id) => {
    setTargets((list) => list.filter((t) => !(t.id === id && t.popped)));
  }, []);

  const hit = (target) => {
    if (!live.current.delete(target.id)) return;
    // Keep it mounted until the finger lifts (see Orb); the timer is a fallback.
    setTargets((list) => list.map((t) => (t.id === target.id ? { ...t, popped: true } : t)));
    later(() => release(target.id), 1500);
    const s = stats.current;
    const px = target.x + target.dx / 2;
    const py = target.y + target.dy / 2;

    if (target.kind === "grump") {
      // Oops: the combo breaks and the clock loses time.
      endsAt.current -= GRUMP_PENALTY_MS;
      haptic.error();
      sfx("wrong");
      addPopup(px, py, "−2s", RING.grump);
      s.misses++;
      breakCombo();
      if (cfg.suddenDeath) later(finish, 250);
      return;
    }

    s.combo++;
    s.hits++;
    s.bestCombo = Math.max(s.bestCombo, s.combo);
    const inFrenzy = Date.now() < frenzyUntil.current;
    const points = pointsFor(target.kind, s.combo, inFrenzy);
    s.score += points;
    setScore(s.score);
    setCombo(s.combo);

    if (target.kind === "clock") {
      endsAt.current += CLOCK_BONUS_MS;
      haptic.success();
      sfx("powerup");
      addPopup(px, py, "+3s", RING.clock);
      return;
    }
    if (target.kind === "frenzy") {
      frenzyUntil.current = Date.now() + FRENZY_MS;
      setFrenzy(true);
      haptic.success();
      sfx("levelup");
    } else if (target.kind === "golden") {
      haptic.success();
      sfx("star");
    } else {
      if (s.combo % 5 === 0) haptic.medium();
      else haptic.tap();
      sfx(popFor(multiplierFor(s.combo))); // pops climb in pitch as the multiplier grows
    }
    const color =
      target.kind === "golden"
        ? "#FFB800"
        : target.kind === "frenzy"
          ? "#B26BFF"
          : target.colors[1];
    addPopup(px, py, `+${points}`, color);
  };

  const missTap = () => {
    if (phase !== "playing") return;
    if (stats.current.combo > 0 || cfg.suddenDeath) {
      haptic.error();
      sfx("wrong");
    }
    miss();
  };

  const glow = useSharedValue(0);
  useEffect(() => {
    glow.set(settle(frenzy ? 1 : 0, MOTION.slow));
  }, [frenzy, glow]);
  const fieldStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));

  return (
    <GameStage theme={GAME.id} onExitAsk={onExitAsk} backdrop={<FrenzyGlow glow={glow} />}>
      <StageHeader
        title={challenge.level ? `Level ${challenge.n}` : GAME.title}
        value={score}
        best={challenge.level ? challenge.bestLabel : best}
      />
      <StageBar
        icon="time"
        text={(timeLeft / 1000).toFixed(1)}
        warn={phase === "playing" && timeLeft < 5000}
        progress={bar}
        colors={
          frenzy
            ? RAINBOW
            : phase === "playing" && timeLeft < 5000
              ? ["#FF8A5B", "#FF4D6A"]
              : ["#FFE08A", "#FF9A3D"]
        }
        right={<ComboBadge combo={combo} />}
      />

      <Animated.View style={[{ flex: 1 }, fieldStyle]}>
        <View
          onStartShouldSetResponder={() => phase === "playing"}
          onResponderGrant={missTap}
          onLayout={(e) =>
            setArea({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })
          }
          style={{ flex: 1 }}
        >
          {targets.map((t) => (
            <Orb key={t.id} target={t} onHit={hit} onRelease={release} />
          ))}
          {popups.map((p) => (
            <Burst key={p.id} {...p} />
          ))}

          {frenzy && (
            <Animated.View
              entering={FadeInDown.duration(MOTION.base)}
              exiting={FadeOut.duration(MOTION.base)}
              pointerEvents="none"
              style={{ position: "absolute", top: 10, alignSelf: "center" }}
            >
              <View className="flex-row items-center rounded-full bg-white/15 px-3 py-1">
                <Ionicons name="sparkles" size={14} color="#FFE08A" />
                <Text className="ml-1 font-body-black text-xs text-white">Frenzy ×2</Text>
              </View>
            </Animated.View>
          )}

          {phase === "ready" && (
            <Animated.View
              exiting={FadeOut.duration(MOTION.base)}
              style={[
                StyleSheet.absoluteFill,
                { alignItems: "center", justifyContent: "center", padding: 24 },
              ]}
            >
              <StartPanel onPress={start} challenge={challenge} extras={cfg.extras} />
            </Animated.View>
          )}
          {phase === "countdown" && <Countdown value={count} />}
        </View>
      </Animated.View>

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
          title="Time's up!"
          game={GAME}
          score={score}
          best={best}
          result={result}
          onPlayAgain={start}
          extra={
            <Text className="mt-2 font-body-semi text-sm text-ink-mute">
              {result.hits} hits · best combo {result.bestCombo}
            </Text>
          }
        />
      )}
    </GameStage>
  );
}
