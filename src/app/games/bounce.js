import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
  useAnimatedStyle,
  useFrameCallback,
  useSharedValue,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle } from "react-native-svg";
import { scheduleOnRN } from "react-native-worklets";

import { PrimaryButton } from "../../components/Buttons";
import { ChallengeGoal, ChallengeResult, LevelsButton } from "../../components/Challenge";
import GameOverModal from "../../components/GameOverModal";
import Mascot from "../../components/Mascot";
import ScorePopup from "../../components/ScorePopup";
import GameStage from "../../components/stage/GameStage";
import { StageBar, StageHeader } from "../../components/stage/StageHud";
import { BOUNCE_DEFAULTS } from "../../games/bounce/levels";
import { getGame } from "../../games/registry";
import useChallenge from "../../games/useChallenge";
import { haptic } from "../../lib/haptics";
import { DURATION as MOTION, settle } from "../../lib/motion";
import { sfx } from "../../lib/sound";
import { useGameStore } from "../../store/useGameStore";
import { cardShadow, display } from "../../theme";

const GAME = getGame("bounce");
const STEP = 118; // vertical distance between platforms
const PLAT_H = 18;
const PIP = 62; // mascot width
const PIP_H = PIP * 1.1;
const JUMP_S = 0.44; // seconds per hop
const PERFECT = 9; // px from centre that counts as a perfect landing
const EDGE = 8;

// Platform looks: a lit top, a deeper underside, and the icon a kind carries.
const TYPES = {
  normal: { top: ["#FFFFFF", "#FFE3F0"], bottom: "#FF9CC8" },
  star: { top: ["#FFF6B8", "#FFE066"], bottom: "#F0A800", icon: "star", tint: "#E89A00" },
  cloud: { top: ["#FFFFFF", "#E6EFFF"], bottom: "#B8CCF5", icon: "cloud", tint: "#8FA9E0" },
  spring: { top: ["#E2FCCB", "#A8EE84"], bottom: "#3FB862", icon: "chevron-up", tint: "#2E9A4F" },
};

// Sky bands you climb through: day, sunset, night (cross-faded by height).
const SKY_DAY = ["#62B8FF", "#A9DCFF", "#FFE6F2"];
const SKY_DUSK = ["#5B3F9E", "#FF7F7A", "#FFD0A0"];
const SKY_NIGHT = ["#070926", "#1E1A55", "#3D2C7A"];
// Fixed star field (fractions of the screen), so it is the same every run.
const STARS = Array.from({ length: 46 }, (_, i) => ({
  x: ((i * 37) % 100) / 100,
  y: ((i * 53 + 11) % 100) / 100,
  r: 0.6 + ((i * 7) % 5) * 0.3,
  o: 0.35 + ((i * 13) % 6) * 0.1,
}));

const CLOUDS = [
  [20, 60, 1],
  [230, 200, 0.8],
  [70, 380, 1.1],
  [250, 520, 0.9],
];

const METRIC_UNITS = { height: "high", score: "pts", perfects: "perfects" };

const widthFor = (level, cfg) => Math.max(58, 150 - level * 2.2) * cfg.widthScale;
const speedFor = (level, cfg) => Math.min(560, 150 + level * 10) * cfg.speedScale;

function typeFor(level, cfg) {
  if (level < 2) return "normal";
  const r = Math.random();
  if (r < cfg.starRate) return "star";
  if (level >= cfg.cloudsFrom && r < cfg.starRate + cfg.cloudRate) return "cloud";
  if (r < cfg.starRate + cfg.cloudRate + cfg.springRate) return "spring";
  return "normal";
}

const freshSim = (w, h, cfg = BOUNCE_DEFAULTS) => ({
  running: false,
  w,
  h,
  n: 0, // level Bun stands on
  mx: w / 2, // moving platform centre
  mw: widthFor(1, cfg),
  mdir: 1,
  mspeed: speedFor(1, cfg),
  waiting: false, // paused while JS sets up the next platform
  jt: -1, // jump progress 0..1, -1 when standing
  px: w / 2,
  pf: 0, // Bun's height in levels (float)
  falling: false,
  fallV: 0,
  done: false,
});

/** A platform: a glossy pill on a deeper underside, with its kind's icon. */
function PlatformBody({ type, width }) {
  const t = TYPES[type];
  return (
    <View style={{ width, height: PLAT_H + 6 }}>
      <View
        style={{
          position: "absolute",
          top: 6,
          left: 0,
          right: 0,
          height: PLAT_H,
          borderRadius: PLAT_H,
          backgroundColor: t.bottom,
        }}
      />
      <LinearGradient
        colors={t.top}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={{
          height: PLAT_H,
          borderRadius: PLAT_H,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <View
          style={{
            position: "absolute",
            top: 3,
            left: PLAT_H / 2,
            right: PLAT_H / 2,
            height: 3,
            borderRadius: 2,
            backgroundColor: "rgba(255,255,255,0.8)",
          }}
        />
        {t.icon && <Ionicons name={t.icon} size={13} color={t.tint} />}
      </LinearGradient>
    </View>
  );
}

function MovingPlatform({ sim, baseY, type }) {
  const style = useAnimatedStyle(() => {
    const s = sim.value;
    return {
      width: s.mw,
      transform: [{ translateX: s.mx - s.mw / 2 }, { translateY: baseY - (s.n + 1) * STEP }],
      opacity: s.waiting ? 0 : 1,
    };
  });
  return (
    <Animated.View style={[{ position: "absolute", left: 0, top: 0 }, style]}>
      <PlatformBody type={type} width="100%" />
    </Animated.View>
  );
}

function Hopper({ sim, baseY, squash }) {
  const style = useAnimatedStyle(() => {
    const s = sim.value;
    // Stretch tall mid-air, squash on landing.
    const air = s.jt >= 0 ? Math.sin(Math.PI * s.jt) : 0;
    const sy = 1 + 0.12 * air - 0.18 * squash.value;
    const sx = 1 - 0.08 * air + 0.16 * squash.value;
    return {
      transform: [
        { translateX: s.px - PIP / 2 },
        { translateY: baseY - s.pf * STEP - PIP_H + 4 },
        { scaleX: sx },
        { scaleY: sy },
        { rotate: s.falling ? `${Math.min(180, s.fallV * 14)}deg` : "0deg" },
      ],
    };
  });
  return (
    <Animated.View
      style={[{ position: "absolute", left: 0, top: 0, transformOrigin: "50% 100%" }, style]}
    >
      <Mascot variant={GAME.mascot} size={PIP} mood="cheer" animated={false} />
    </Animated.View>
  );
}

/** Puffy clouds that scroll at a third of the camera speed and wrap around. */
function ParallaxCloud({ cam, x, y, scale, height, fade }) {
  const style = useAnimatedStyle(() => {
    const span = height + 120;
    const yy = (((y + cam.value * 0.35) % span) + span) % span;
    return {
      opacity: 1 - fade.value * 0.75,
      transform: [{ translateX: x }, { translateY: yy - 60 }, { scale }],
    };
  });
  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, top: 0 }, style]}>
      <View
        style={{
          width: 96,
          height: 32,
          borderRadius: 16,
          backgroundColor: "rgba(255,255,255,0.85)",
        }}
      />
      <View
        style={{
          position: "absolute",
          left: 16,
          top: -18,
          width: 44,
          height: 44,
          borderRadius: 22,
          backgroundColor: "rgba(255,255,255,0.85)",
        }}
      />
      <View
        style={{
          position: "absolute",
          left: 46,
          top: -10,
          width: 34,
          height: 34,
          borderRadius: 17,
          backgroundColor: "rgba(255,255,255,0.85)",
        }}
      />
    </Animated.View>
  );
}

/**
 * The whole-screen sky behind the HUD and the climb: day, cross-fading to
 * sunset then a starry night as you rise, with a soft dark wash at the top so
 * the white HUD always reads.
 */
function Sky({ dusk, night }) {
  const duskStyle = useAnimatedStyle(() => ({ opacity: dusk.value }));
  const nightStyle = useAnimatedStyle(() => ({ opacity: night.value }));
  return (
    <>
      <LinearGradient colors={SKY_DAY} style={StyleSheet.absoluteFill} />
      <Animated.View style={[StyleSheet.absoluteFill, duskStyle]}>
        <LinearGradient colors={SKY_DUSK} style={{ flex: 1 }} />
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, nightStyle]}>
        <LinearGradient colors={SKY_NIGHT} style={{ flex: 1 }} />
        <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
          {STARS.map((s, i) => (
            <Circle
              key={i}
              cx={`${s.x * 100}%`}
              cy={`${s.y * 100}%`}
              r={s.r}
              fill="#FFFFFF"
              opacity={s.o}
            />
          ))}
        </Svg>
      </Animated.View>
      <LinearGradient
        colors={["rgba(12,10,48,0.5)", "rgba(12,10,48,0)"]}
        style={{ position: "absolute", top: 0, left: 0, right: 0, height: 220 }}
      />
    </>
  );
}

const LEGEND = [
  { type: "star", text: "+5" },
  { type: "spring", text: "+3" },
  { type: "cloud", text: "Melts fast" },
];

function StartCard({ challenge, onStart }) {
  return (
    <Animated.View
      entering={FadeInDown.duration(MOTION.slow)}
      style={{ width: "100%", maxWidth: 330 }}
    >
      <View style={{ alignItems: "center", zIndex: 1, marginBottom: -34 }}>
        <Mascot variant={GAME.mascot} size={110} mood="cheer" />
      </View>
      <View style={cardShadow} className="items-center rounded-[28px] bg-white px-5 pb-5 pt-9">
        <Text style={display(32)}>Bounce Buddy</Text>
        {challenge.level ? (
          <ChallengeGoal level={challenge.level} n={challenge.n} />
        ) : (
          <>
            <Text className="mt-1 text-center font-body-semi text-sm leading-5 text-ink-soft">
              Tap to hop onto the sliding platform.{"\n"}Land dead centre for a PERFECT.
            </Text>
            <View className="mt-4 w-full flex-row justify-between">
              {LEGEND.map(({ type, text }) => (
                <View key={type} className="items-center" style={{ width: "32%" }}>
                  <PlatformBody type={type} width={58} />
                  <Text className="mt-1 font-body-bold text-[13px] text-ink">{text}</Text>
                </View>
              ))}
            </View>
          </>
        )}
        <PrimaryButton
          title="Start climbing"
          icon="arrow-up"
          onPress={onStart}
          style={{ marginTop: 18 }}
        />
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
export default function BounceBuddyScreen() {
  const { level } = useLocalSearchParams();
  return <BounceBuddy key={level ?? "endless"} />;
}

function BounceBuddy() {
  const best = useGameStore((s) => s.best[GAME.id]);
  const recordGame = useGameStore((s) => s.recordGame);
  const challenge = useChallenge(GAME.id);
  const cfg = useMemo(
    () => ({ ...BOUNCE_DEFAULTS, ...(challenge.level?.config ?? {}) }),
    [challenge.level],
  );

  const [phase, setPhase] = useState("ready"); // ready | playing | over
  const [field, setField] = useState({ w: 360, h: 600 });
  const [score, setScore] = useState(0);
  const [height, setHeight] = useState(0);
  const [platforms, setPlatforms] = useState([]); // frozen platforms
  const [nextType, setNextType] = useState("normal");
  const [popups, setPopups] = useState([]);
  const [result, setResult] = useState(null);

  const sim = useSharedValue(freshSim(360, 600));
  const cam = useSharedValue(0);
  const squash = useSharedValue(0);
  const dusk = useSharedValue(0);
  const night = useSharedValue(0);
  const run = useRef({ score: 0, perfects: 0, bestPerfects: 0, streak: 0, level: 0 });
  const baseY = field.h - 110;

  const handlers = useRef(null);
  const timeLimit = useRef(null);
  const [secondsLeft, setSecondsLeft] = useState(null);
  const deadline = useRef(0);
  const clockLeft = useRef(null); // ms left on a paused level clock
  const pausedRef = useRef(false);
  const [paused, setPaused] = useState(false);
  const emit = useCallback((type, a, b) => handlers.current?.(type, a, b), []);

  const loop = useFrameCallback((frame) => {
    const dt = Math.min(0.05, (frame.timeSincePreviousFrame ?? 16) / 1000);
    sim.modify((s) => {
      "worklet";
      if (!s.running) return s;

      if (!s.waiting && !s.falling) {
        s.mx += s.mdir * s.mspeed * dt;
        const lo = s.mw / 2 + EDGE;
        const hi = s.w - s.mw / 2 - EDGE;
        if (s.mx > hi) {
          s.mx = hi;
          s.mdir = -1;
        } else if (s.mx < lo) {
          s.mx = lo;
          s.mdir = 1;
        }
      }

      if (s.jt >= 0) {
        s.jt += dt / JUMP_S;
        if (s.jt >= 1) {
          s.jt = -1;
          const dx = s.px - s.mx;
          if (Math.abs(dx) <= s.mw / 2 + 4) {
            s.pf = s.n + 1;
            s.waiting = true;
            scheduleOnRN(emit, "land", dx, s.mx);
          } else {
            s.pf = s.n + 1;
            s.falling = true;
            s.fallV = 0;
            scheduleOnRN(emit, "miss", 0, 0);
          }
        } else {
          s.pf = s.n + s.jt + 0.55 * Math.sin(Math.PI * s.jt);
        }
      }

      if (s.falling) {
        s.fallV += 26 * dt;
        s.pf -= s.fallV * dt;
        if (!s.done && s.pf < s.n - 5) {
          s.done = true;
          s.running = false;
          scheduleOnRN(emit, "over", 0, 0);
        }
      }
      return s;
    });
  }, false);

  const popup = useCallback(
    (text, color) => {
      const id = Math.random();
      const x = sim.get().px;
      setPopups((p) => [...p, { id, x, y: baseY - PIP_H - 10, text, color }]);
      setTimeout(() => setPopups((p) => p.filter((q) => q.id !== id)), 700);
    },
    [sim, baseY],
  );

  useEffect(() => {
    handlers.current = (type, dx, mx) => {
      const r = run.current;
      if (type === "land") {
        const level = r.level + 1;
        r.level = level;
        const landedType = nextType;
        const perfect = Math.abs(dx) < PERFECT;
        let gained = 1;
        if (perfect) {
          r.streak++;
          r.perfects++;
          r.bestPerfects = Math.max(r.bestPerfects, r.perfects);
          gained += 2;
        } else {
          r.streak = 0;
        }
        if (landedType === "star") gained += 5;
        if (landedType === "spring") gained += 3;
        r.score += gained;
        setScore(r.score);
        setHeight(level);

        const s0 = sim.get();
        setPlatforms((list) => [...list.slice(-6), { level, x: mx, w: s0.mw, type: landedType }]);

        squash.set(withSequence(withTiming(1, { duration: 70 }), settle(0)));
        cam.set(settle(level * STEP));
        dusk.set(withTiming(Math.min(1, Math.max(0, (level - 15) / 15)), { duration: 900 }));
        night.set(withTiming(Math.min(1, Math.max(0, (level - 35) / 15)), { duration: 900 }));

        sfx("land");
        if (perfect) {
          haptic.success();
          sfx("perfect");
          popup(r.streak > 1 ? `PERFECT ×${r.streak}` : "PERFECT!", "#FF3D8B");
        } else if (landedType === "star") {
          haptic.success();
          sfx("star");
          popup("+5", "#FFC300");
        } else if (landedType === "spring") {
          haptic.medium();
          sfx("jump");
          popup("BOING +3", "#4CC46B");
        } else {
          haptic.tap();
        }

        // Set up the next moving platform and resume.
        const upcoming = typeFor(level + 1, cfg);
        setNextType(upcoming);
        const w = widthFor(level + 1, cfg);
        // Worked out here on the JS thread: the worklet below runs on the UI
        // thread, where calling a plain JS function crashes the app.
        const speed = speedFor(level + 1, cfg);
        const dir = Math.random() < 0.5 ? 1 : -1;
        sim.modify((s) => {
          "worklet";
          s.n = level;
          s.mw = w;
          s.mspeed = speed;
          s.mdir = dir;
          s.mx = dir === 1 ? w / 2 + EDGE : s.w - w / 2 - EDGE;
          s.waiting = false;
          return s;
        });

        // Clouds melt away: hop off within 1.4s or fall.
        if (landedType === "cloud") {
          setTimeout(() => {
            if (run.current.level !== level) return;
            setPlatforms((list) => list.filter((p) => p.level !== level));
            sim.modify((s) => {
              "worklet";
              if (s.n === level && s.jt < 0 && !s.falling) {
                s.falling = true;
                s.fallV = 0;
              }
              return s;
            });
            haptic.error();
            sfx("wrong");
          }, 1400);
        }
      } else if (type === "miss") {
        r.perfects = 0;
        haptic.error();
        sfx("wrong");
      } else if (type === "over") {
        loop.setActive(false);
        setPhase("over");
        haptic.heavy();
        clearTimeout(timeLimit.current);
        const records = { bounceHeight: r.level, bouncePerfects: r.bestPerfects };
        if (challenge.level) {
          const res = challenge.complete(
            { height: r.level, score: r.score, perfects: r.bestPerfects },
            records,
          );
          setResult({ ...res, challenge: true });
          return;
        }
        const outcome = recordGame(GAME.id, r.score, { xp: 10 + r.level, records });
        setResult({ ...outcome, height: r.level, perfects: r.bestPerfects });
      }
    };
  }, [cam, cfg, challenge, dusk, loop, night, nextType, popup, recordGame, sim, squash]);

  useEffect(() => () => clearTimeout(timeLimit.current), []);

  // Visible countdown for timed levels.
  const timed = cfg.timeLimit > 0 && phase === "playing" && !paused;
  useEffect(() => {
    if (!timed) return undefined;
    const id = setInterval(() => setSecondsLeft((t) => Math.max(0, (t ?? 0) - 1)), 1000);
    return () => clearInterval(id);
  }, [timed]);

  const jump = () => {
    if (phase !== "playing") return;
    const s = sim.get();
    if (s.jt >= 0 || s.waiting || s.falling) return;
    sim.modify((v) => {
      "worklet";
      if (v.jt < 0 && !v.waiting && !v.falling) v.jt = 0;
      return v;
    });
    haptic.select();
    sfx("jump");
  };

  // A timed level ends the climb when its clock runs out.
  const endByClock = useCallback(() => {
    sim.modify((v) => {
      "worklet";
      v.running = false;
      return v;
    });
    handlers.current?.("over");
  }, [sim]);

  // "Leave the game?" freezes the climb, and a timed level's clock, until you stay.
  const onExitAsk = useCallback(
    (asking) => {
      if (asking) {
        if (phase !== "playing") return;
        pausedRef.current = true;
        setPaused(true);
        loop.setActive(false);
        if (cfg.timeLimit > 0) {
          clearTimeout(timeLimit.current);
          clockLeft.current = Math.max(0, deadline.current - Date.now());
        }
        return;
      }
      if (!pausedRef.current) return;
      pausedRef.current = false;
      setPaused(false);
      loop.setActive(true);
      if (clockLeft.current != null) {
        const left = clockLeft.current;
        clockLeft.current = null;
        deadline.current = Date.now() + left;
        timeLimit.current = setTimeout(endByClock, left);
      }
    },
    [cfg.timeLimit, endByClock, loop, phase],
  );

  const start = () => {
    run.current = { score: 0, perfects: 0, bestPerfects: 0, streak: 0, level: 0 };
    setScore(0);
    setHeight(0);
    setPopups([]);
    setResult(null);
    setNextType("normal");
    setPlatforms([{ level: 0, x: field.w / 2, w: 170, type: "normal" }]);
    cam.set(0);
    dusk.set(0);
    night.set(0);
    const fresh = freshSim(field.w, field.h, cfg);
    fresh.mx = fresh.mw / 2 + EDGE;
    fresh.running = true;
    sim.set(fresh);
    setPhase("playing");
    loop.setActive(true);
    // Timed levels end the climb when the clock runs out.
    clearTimeout(timeLimit.current);
    setSecondsLeft(cfg.timeLimit > 0 ? cfg.timeLimit : null);
    if (cfg.timeLimit > 0) {
      deadline.current = Date.now() + cfg.timeLimit * 1000;
      timeLimit.current = setTimeout(endByClock, cfg.timeLimit * 1000);
    }
  };

  const worldStyle = useAnimatedStyle(() => ({ transform: [{ translateY: cam.value }] }));
  const clock = useSharedValue(1);
  useEffect(() => {
    if (cfg.timeLimit > 0 && secondsLeft != null) {
      clock.set(settle(secondsLeft / cfg.timeLimit, MOTION.slow));
    }
  }, [secondsLeft, cfg.timeLimit, clock]);

  return (
    <GameStage theme={GAME.id} onExitAsk={onExitAsk} backdrop={<Sky dusk={dusk} night={night} />}>
      <StageHeader
        title={challenge.level ? `Level ${challenge.n}` : GAME.title}
        value={score}
        best={challenge.level ? challenge.bestLabel : best}
      />
      {cfg.timeLimit > 0 && (
        <StageBar
          icon="time"
          text={`${secondsLeft ?? cfg.timeLimit}s`}
          warn={phase === "playing" && secondsLeft != null && secondsLeft <= 5}
          progress={clock}
          colors={["#FFE08A", "#FF9A3D"]}
          right={
            <View className="flex-row items-center">
              <Ionicons name="arrow-up" size={14} color="#FFFFFF" />
              <Text className="ml-0.5 font-body-black text-sm text-white">{height}</Text>
            </View>
          }
        />
      )}

      <View
        style={{ flex: 1 }}
        onLayout={(e) => {
          const { width, height: h } = e.nativeEvent.layout;
          setField({ w: width, h });
          sim.modify((s) => {
            "worklet";
            s.w = width;
            s.h = h;
            return s;
          });
        }}
        onStartShouldSetResponder={() => phase === "playing"}
        onResponderGrant={jump}
      >
        {/* Clouds drift inside the play area only, so they never cross the HUD. */}
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: "hidden" }]}>
          {CLOUDS.map(([x, y, sc], i) => (
            <ParallaxCloud key={i} cam={cam} x={x} y={y} scale={sc} height={field.h} fade={night} />
          ))}
        </View>

        {/* How high you are, written large into the sky. */}
        <Text
          pointerEvents="none"
          style={[
            display(120),
            { position: "absolute", top: 0, alignSelf: "center", color: "rgba(255,255,255,0.4)" },
          ]}
        >
          {height}
        </Text>

        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, worldStyle]}>
          {platforms.map((p) => (
            <Animated.View
              key={p.level}
              exiting={FadeOut.duration(250)}
              style={{ position: "absolute", left: p.x - p.w / 2, top: baseY - p.level * STEP }}
            >
              <PlatformBody type={p.type} width={p.w} />
            </Animated.View>
          ))}
          {phase === "playing" && <MovingPlatform sim={sim} baseY={baseY} type={nextType} />}
          {phase !== "ready" && <Hopper sim={sim} baseY={baseY} squash={squash} />}
        </Animated.View>

        {popups.map((p) => (
          <ScorePopup key={p.id} {...p} textColor="#FFFFFF" />
        ))}

        {phase === "playing" && height === 0 && (
          <Animated.View
            entering={FadeIn.delay(300)}
            exiting={FadeOut}
            pointerEvents="none"
            style={{ position: "absolute", bottom: 24, alignSelf: "center" }}
          >
            <View
              style={cardShadow}
              className="flex-row items-center rounded-full bg-white px-4 py-2"
            >
              <Ionicons name="hand-left" size={15} color="#1A1A40" />
              <Text className="ml-1.5 font-body-bold text-sm text-ink">Tap anywhere to hop!</Text>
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
            <StartCard challenge={challenge} onStart={start} />
          </Animated.View>
        )}
      </View>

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
          title="Whoops!"
          game={GAME}
          score={score}
          best={best}
          result={result}
          onPlayAgain={start}
          extra={
            <Text className="mt-2 font-body-semi text-sm text-ink-mute">
              Height {result.height} · {result.perfects} perfect landing
              {result.perfects === 1 ? "" : "s"}
            </Text>
          }
        />
      )}
    </GameStage>
  );
}
