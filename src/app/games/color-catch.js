import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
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
import { scheduleOnRN } from "react-native-worklets";

import { PrimaryButton } from "../../components/Buttons";
import { ChallengeGoal, ChallengeResult, LevelsButton } from "../../components/Challenge";
import GameOverModal from "../../components/GameOverModal";
import Mascot from "../../components/Mascot";
import ScorePopup from "../../components/ScorePopup";
import GameStage from "../../components/stage/GameStage";
import { StageHeader, WARN } from "../../components/stage/StageHud";
import { COLOR_CATCH_DEFAULTS } from "../../games/colorCatch/levels";
import { getGame } from "../../games/registry";
import useChallenge from "../../games/useChallenge";
import { haptic } from "../../lib/haptics";
import { DURATION as MOTION, settle } from "../../lib/motion";
import { popFor, sfx } from "../../lib/sound";
import useTilt from "../../lib/useTilt";
import { useGameStore } from "../../store/useGameStore";
import { cardShadow, display } from "../../theme";

const GAME = getGame("color-catch");
const COLORS = ["#FF4D6D", "#3F8CFF", "#2BD67B", "#FFB800"];
const NAMES = ["Red", "Blue", "Green", "Yellow"];
const POOL = 12; // max drops on screen at once
const R = 17; // drop radius
const BASKET_W = 104;
const PLAYER_H = 118; // mascot + basket height
const FLOOR = 14; // the lit floor strip Pom stands on
const METRIC_UNITS = { score: "pts", catches: "catches", switches: "switches" };

// Drop kinds
const DROP = 0;
const STAR = 1; // grants a shield
const CLOCK = 2; // slows time for a moment

const freshDrops = () =>
  Array.from({ length: POOL }, () => ({ a: 0, x: 0, y: 0, v: 0, c: 0, k: DROP }));

// Level rules live in the sim so the UI-thread worklet can read them.
const freshSim = (w, h, cfg = COLOR_CATCH_DEFAULTS) => ({
  switchEvery: cfg.switchEvery,
  speedScale: cfg.speedScale,
  spawnScale: cfg.spawnScale,
  targetShare: cfg.targetShare,
  powerups: cfg.powerups,
  nColors: cfg.colors,
  running: false,
  w,
  h,
  px: w / 2,
  t: 0,
  spawnAcc: 0,
  target: 0,
  next: 1,
  targetT: 0,
  warned: false,
  slowT: 0,
  drops: freshDrops(),
});

/** A glowing drop (pointed corner up-left); power-ups are white/gold orbs with an icon. */
function Drop({ i, sim }) {
  const style = useAnimatedStyle(() => {
    const d = sim.value.drops[i];
    const wobble = 1 + 0.08 * Math.sin(sim.value.t * 9 + i);
    const fill = d.k === DROP ? COLORS[d.c] : d.k === STAR ? "#FFD84D" : "#FFFFFF";
    return {
      opacity: d.a ? 1 : 0,
      backgroundColor: fill,
      shadowColor: fill,
      transform: [
        { translateX: d.x - R },
        { translateY: d.y - R },
        { scaleX: wobble },
        { rotate: d.k === DROP ? "45deg" : "0deg" },
      ],
    };
  });
  const starStyle = useAnimatedStyle(() => ({ opacity: sim.value.drops[i].k === STAR ? 1 : 0 }));
  const clockStyle = useAnimatedStyle(() => ({ opacity: sim.value.drops[i].k === CLOCK ? 1 : 0 }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: "absolute",
          width: R * 2,
          height: R * 2,
          borderRadius: R,
          borderTopLeftRadius: 3,
          alignItems: "center",
          justifyContent: "center",
          shadowOpacity: 0.8,
          shadowRadius: 10,
          shadowOffset: { width: 0, height: 0 },
          elevation: 6,
        },
        style,
      ]}
    >
      <View
        style={{
          position: "absolute",
          top: 7,
          left: 9,
          width: 9,
          height: 6,
          borderRadius: 4,
          backgroundColor: "rgba(255,255,255,0.7)",
        }}
      />
      <Animated.View style={[{ position: "absolute" }, starStyle]}>
        <Ionicons name="star" size={17} color="#FFFFFF" />
      </Animated.View>
      <Animated.View style={[{ position: "absolute" }, clockStyle]}>
        <Ionicons name="hourglass" size={16} color="#3F8CFF" />
      </Animated.View>
    </Animated.View>
  );
}

function Player({ sim, pulse, shield }) {
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: sim.value.px - BASKET_W / 2 }],
  }));
  const squash = useAnimatedStyle(() => ({
    transform: [{ scaleY: 1 - 0.12 * pulse.value }, { scaleX: 1 + 0.1 * pulse.value }],
  }));
  const basket = useAnimatedStyle(() => ({
    backgroundColor: COLORS[sim.value.target],
    shadowColor: COLORS[sim.value.target],
  }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        { position: "absolute", bottom: FLOOR, left: 0, width: BASKET_W, height: PLAYER_H },
        style,
      ]}
    >
      <Animated.View style={[{ alignItems: "center", transformOrigin: "50% 100%" }, squash]}>
        <Mascot variant={GAME.mascot} size={84} mood="cheer" />
        <Animated.View
          style={[
            {
              marginTop: -34,
              width: BASKET_W,
              height: 34,
              borderBottomLeftRadius: 34,
              borderBottomRightRadius: 34,
              borderTopLeftRadius: 8,
              borderTopRightRadius: 8,
              borderWidth: 3,
              borderColor: "#FFFFFF",
              overflow: "hidden",
              shadowOpacity: 0.7,
              shadowRadius: 12,
              shadowOffset: { width: 0, height: 0 },
              elevation: 6,
            },
            basket,
          ]}
        >
          <View
            style={{
              position: "absolute",
              top: 3,
              left: 10,
              right: 10,
              height: 6,
              borderRadius: 3,
              backgroundColor: "rgba(255,255,255,0.45)",
            }}
          />
        </Animated.View>
      </Animated.View>
      {shield && (
        <Animated.View
          entering={FadeIn.duration(MOTION.base)}
          exiting={FadeOut.duration(MOTION.base)}
          style={{
            position: "absolute",
            left: -10,
            top: -8,
            width: BASKET_W + 20,
            height: PLAYER_H + 10,
            borderRadius: 60,
            borderWidth: 2.5,
            borderColor: "#FFD84D",
            backgroundColor: "rgba(255,216,77,0.14)",
          }}
        />
      )}
    </Animated.View>
  );
}

/** The colour to catch, the one coming next, and the hearts/clock. */
function TargetRow({ target, warning, lives, maxLives, secondsLeft, slow }) {
  return (
    <View className="mt-1.5 flex-row items-center justify-between px-4">
      <View className="flex-row items-center">
        <View className="flex-row items-center rounded-full bg-white/10 py-1 pl-1 pr-3">
          <View
            style={{
              width: 24,
              height: 24,
              borderRadius: 12,
              backgroundColor: COLORS[target],
              borderWidth: 2,
              borderColor: "rgba(255,255,255,0.85)",
              shadowColor: COLORS[target],
              shadowOpacity: 0.8,
              shadowRadius: 8,
              shadowOffset: { width: 0, height: 0 },
              elevation: 4,
            }}
          />
          <Text className="ml-2 font-body-black text-sm text-white">Catch {NAMES[target]}</Text>
        </View>
        {warning != null && (
          <Animated.View
            key={warning}
            entering={FadeIn.duration(MOTION.base)}
            exiting={FadeOut.duration(MOTION.fast)}
          >
            <View className="ml-1.5 flex-row items-center rounded-full bg-[#FFD84D] px-2.5 py-1">
              <Text className="font-body-black text-xs text-ink">Next</Text>
              <View
                style={{
                  marginLeft: 6,
                  width: 14,
                  height: 14,
                  borderRadius: 7,
                  backgroundColor: COLORS[warning],
                }}
              />
            </View>
          </Animated.View>
        )}
        {slow && (
          <Animated.View entering={FadeIn.duration(MOTION.base)} exiting={FadeOut}>
            <View className="ml-1.5 flex-row items-center rounded-full bg-white/10 px-2 py-1">
              <Ionicons name="hourglass" size={12} color="#8FB8FF" />
              <Text className="ml-1 font-body-black text-xs text-white">Slow</Text>
            </View>
          </Animated.View>
        )}
      </View>
      <View className="flex-row items-center">
        {secondsLeft != null && (
          <Text
            className="mr-2 font-body-black text-sm"
            style={{ color: secondsLeft <= 5 ? WARN : "#FFFFFF" }}
          >
            {secondsLeft}s
          </Text>
        )}
        {Array.from({ length: maxLives }, (_, i) => (
          <Ionicons
            key={i}
            name="heart"
            size={18}
            color={i < lives ? "#FF4D6D" : "rgba(255,255,255,0.18)"}
            style={{ marginLeft: 2 }}
          />
        ))}
      </View>
    </View>
  );
}

function StartCard({ challenge, cfg, controlHint, onStart }) {
  return (
    <Animated.View
      entering={FadeInDown.duration(MOTION.slow)}
      style={{ width: "100%", maxWidth: 330 }}
    >
      <View style={{ alignItems: "center", zIndex: 1, marginBottom: -34 }}>
        <Mascot variant={GAME.mascot} size={110} mood="cheer" />
      </View>
      <View style={cardShadow} className="items-center rounded-[28px] bg-white px-5 pb-5 pt-9">
        <Text style={display(32)}>Color Catch</Text>
        {challenge.level ? (
          <ChallengeGoal level={challenge.level} n={challenge.n} />
        ) : (
          <>
            <Text className="mt-1 text-center font-body-semi text-sm leading-5 text-ink-soft">
              Catch only the colour shown up top.{"\n"}It changes every {cfg.switchEvery}s, and a
              wrong one costs a heart.
            </Text>
            <View className="mt-4 w-full flex-row justify-around">
              <View className="flex-row items-center">
                <View className="h-6 w-6 items-center justify-center rounded-full bg-[#FFD84D]">
                  <Ionicons name="star" size={13} color="#FFFFFF" />
                </View>
                <Text className="ml-1.5 font-body-bold text-[13px] text-ink">Shield</Text>
              </View>
              <View className="flex-row items-center">
                <View className="h-6 w-6 items-center justify-center rounded-full bg-[#EAF2FF]">
                  <Ionicons name="hourglass" size={13} color="#3F8CFF" />
                </View>
                <Text className="ml-1.5 font-body-bold text-[13px] text-ink">Slow-mo</Text>
              </View>
            </View>
          </>
        )}
        <View className="mt-3 flex-row items-center rounded-full bg-[#F3F1F8] px-3.5 py-1.5">
          <Ionicons name="phone-portrait-outline" size={14} color="#1A1A40" />
          <Text className="ml-1.5 font-body-bold text-xs text-ink">{controlHint}</Text>
        </View>
        <PrimaryButton
          title="Start"
          icon="color-palette"
          onPress={onStart}
          style={{ marginTop: 16 }}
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
export default function ColorCatchScreen() {
  const { level } = useLocalSearchParams();
  return <ColorCatch key={level ?? "endless"} />;
}

function ColorCatch() {
  const best = useGameStore((s) => s.best[GAME.id]);
  const recordGame = useGameStore((s) => s.recordGame);
  const challenge = useChallenge(GAME.id);
  const cfg = useMemo(
    () => ({ ...COLOR_CATCH_DEFAULTS, ...(challenge.level?.config ?? {}) }),
    [challenge.level],
  );
  const LIVES = cfg.lives;
  const mode = useGameStore((s) => s.controls?.colorCatch ?? "tilt");

  const [phase, setPhase] = useState("ready"); // ready | playing | over
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(LIVES);
  const [target, setTarget] = useState(0);
  const [warning, setWarning] = useState(null); // upcoming colour index
  const [shield, setShield] = useState(false);
  const [slow, setSlow] = useState(false);
  const [popups, setPopups] = useState([]);
  const [result, setResult] = useState(null);

  const { tilt, available: tiltAvailable } = useTilt(mode === "tilt" && phase === "playing");
  const useTiltNow = mode === "tilt" && tiltAvailable === true;

  const sim = useSharedValue(freshSim(360, 600));
  const dragX = useSharedValue(-1);
  const keyDir = useSharedValue(0);
  const tiltOn = useSharedValue(false);
  const pulse = useSharedValue(0);
  const flash = useSharedValue(0);
  const shake = useSharedValue(0);

  const run = useRef({
    score: 0,
    streak: 0,
    lives: LIVES,
    shield: false,
    switches: 0,
    catches: 0,
    clean: 0,
    lostLife: false,
  });
  const roundTimer = useRef(null);
  const [secondsLeft, setSecondsLeft] = useState(null);
  const deadline = useRef(0);
  const clockLeft = useRef(null); // ms left on a paused round clock
  const pausedRef = useRef(false);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    tiltOn.set(useTiltNow);
  }, [useTiltNow, tiltOn]);

  // ---- UI-thread simulation -------------------------------------------------
  const handlers = useRef(null);
  const emit = useCallback((type, a, b) => handlers.current?.(type, a, b), []);

  const loop = useFrameCallback((frame) => {
    const dt = Math.min(0.05, (frame.timeSincePreviousFrame ?? 16) / 1000);
    sim.modify((s) => {
      "worklet";
      if (!s.running) return s;
      s.t += dt;
      const half = BASKET_W / 2;
      const margin = half + 14; // keep the basket clear of the rounded corners

      // Movement: drag wins, then keyboard, then tilt.
      if (dragX.value >= 0) s.px += (dragX.value - s.px) * Math.min(1, dt * 18);
      else if (keyDir.value !== 0) s.px += keyDir.value * 560 * dt;
      else if (tiltOn.value) {
        const t = tilt.value;
        const k = Math.abs(t) < 0.04 ? 0 : Math.max(-1, Math.min(1, t / 0.35));
        s.px += k * 760 * dt;
      }
      s.px = Math.max(margin, Math.min(s.w - margin, s.px));

      // Target colour rotation, with a warning shortly before each switch.
      s.targetT += dt;
      if (!s.warned && s.targetT > s.switchEvery - 1.6) {
        s.warned = true;
        scheduleOnRN(emit, "warn", s.next);
      }
      if (s.targetT >= s.switchEvery) {
        s.target = s.next;
        let n = Math.floor(Math.random() * (s.nColors - 1));
        if (n >= s.target) n += 1;
        s.next = n;
        s.targetT = 0;
        s.warned = false;
        scheduleOnRN(emit, "switch", s.target);
      }

      // Spawning gets faster over time.
      s.spawnAcc += dt;
      const interval = Math.max(0.36, 0.95 - s.t * 0.008) * s.spawnScale;
      if (s.spawnAcc >= interval) {
        s.spawnAcc = 0;
        for (let i = 0; i < POOL; i++) {
          const d = s.drops[i];
          if (d.a) continue;
          const roll = Math.random();
          d.k = s.powerups && roll < 0.05 ? STAR : s.powerups && roll < 0.09 ? CLOCK : DROP;
          let c = s.target;
          if (Math.random() > s.targetShare) {
            c = Math.floor(Math.random() * (s.nColors - 1));
            if (c >= s.target) c += 1;
          }
          d.c = c;
          d.x = R + 6 + Math.random() * (s.w - 2 * R - 12);
          d.y = -R;
          d.v = Math.min(440, 160 + s.t * 3.4) * s.speedScale * (0.85 + Math.random() * 0.3);
          d.a = 1;
          break;
        }
      }

      // Falling + catching.
      const slowF = s.slowT > 0 ? 0.4 : 1;
      if (s.slowT > 0) s.slowT -= dt;
      const catchY = s.h - PLAYER_H + 38;
      for (let i = 0; i < POOL; i++) {
        const d = s.drops[i];
        if (!d.a) continue;
        d.y += d.v * dt * slowF;
        if (d.y >= catchY && d.y <= catchY + 34 && Math.abs(d.x - s.px) < half + R * 0.4) {
          d.a = 0;
          // Packed event code: kind, whether it matched the target, and its colour.
          scheduleOnRN(emit, "catch", d.k * 100 + (d.c === s.target ? 10 : 0) + d.c, d.x);
        } else if (d.y > s.h + R * 2) {
          d.a = 0;
        }
      }
      return s;
    });
  }, false);

  // ---- JS-side reactions to simulation events -------------------------------
  const addPopup = useCallback(
    (x, text, color) => {
      const id = Math.random();
      const y = sim.get().h - PLAYER_H + 20;
      setPopups((p) => [...p, { id, x, y, text, color }]);
      setTimeout(() => setPopups((p) => p.filter((q) => q.id !== id)), 700);
    },
    [sim],
  );

  const endGame = useCallback(() => {
    loop.setActive(false);
    sim.modify((s) => {
      "worklet";
      s.running = false;
      return s;
    });
    setPhase("over");
    haptic.heavy();
    clearTimeout(roundTimer.current);
    const r = run.current;
    const records = { ccSwitches: r.switches, ccClean: r.clean };
    if (challenge.level) {
      const res = challenge.complete(
        { score: r.score, catches: r.catches, switches: r.switches },
        records,
      );
      setResult({ ...res, challenge: true });
      return;
    }
    const outcome = recordGame(GAME.id, r.score, {
      xp: 10 + Math.floor(r.score / 2),
      records,
    });
    setResult({ ...outcome, switches: r.switches });
  }, [challenge, loop, sim, recordGame]);
  useEffect(() => () => clearTimeout(roundTimer.current), []);

  // Visible countdown for timed levels.
  const timed = cfg.duration > 0 && phase === "playing" && !paused;
  useEffect(() => {
    if (!timed) return undefined;
    const id = setInterval(() => setSecondsLeft((t) => Math.max(0, (t ?? 0) - 1)), 1000);
    return () => clearInterval(id);
  }, [timed]);

  useEffect(() => {
    handlers.current = (type, a, b) => {
      const r = run.current;
      if (type === "warn") {
        setWarning(a);
        haptic.select();
        sfx("warn");
      } else if (type === "switch") {
        setTarget(a);
        setWarning(null);
        r.switches++;
        haptic.medium();
        sfx("switch");
      } else if (type === "catch") {
        const kind = Math.floor(a / 100);
        const good = Math.floor(a / 10) % 10 === 1;
        const color = COLORS[a % 10];
        pulse.set(withSequence(withTiming(1, { duration: 70 }), settle(0)));
        if (kind === STAR) {
          r.shield = true;
          setShield(true);
          r.score += 3;
          haptic.success();
          sfx("powerup");
          addPopup(b, "+3", "#FFD84D");
        } else if (kind === CLOCK) {
          sim.modify((s) => {
            "worklet";
            s.slowT = 3;
            return s;
          });
          setSlow(true);
          setTimeout(() => setSlow(false), 3000);
          r.score += 1;
          haptic.success();
          sfx("powerup");
          addPopup(b, "SLOW-MO", "#3F8CFF");
        } else if (good) {
          r.catches++;
          r.streak++;
          const mult = 1 + Math.floor(r.streak / 8);
          r.score += mult;
          haptic.tap();
          sfx(mult === 1 ? "catch" : popFor(mult));
          addPopup(b, `+${mult}`, color);
        } else if (r.shield) {
          r.shield = false;
          setShield(false);
          r.streak = 0;
          haptic.medium();
          sfx("shield");
          addPopup(b, "BLOCKED", "#FFB800");
        } else {
          r.streak = 0;
          r.lives--;
          if (!r.lostLife) {
            r.lostLife = true;
            r.clean = r.score;
          }
          setLives(r.lives);
          haptic.error();
          sfx("wrong");
          flash.set(
            withSequence(withTiming(1, { duration: 60 }), withTiming(0, { duration: 380 })),
          );
          shake.set(
            withSequence(
              withTiming(-8, { duration: 40 }),
              withTiming(8, { duration: 40 }),
              withTiming(0, { duration: 40 }),
            ),
          );
          if (r.lives <= 0) endGame();
        }
        if (!r.lostLife) r.clean = r.score;
        setScore(r.score);
      }
    };
  }, [addPopup, endGame, flash, pulse, shake, sim]);

  const start = () => {
    run.current = {
      score: 0,
      streak: 0,
      lives: LIVES,
      shield: false,
      switches: 0,
      catches: 0,
      clean: 0,
      lostLife: false,
    };
    setScore(0);
    setLives(LIVES);
    setShield(false);
    setSlow(false);
    setWarning(null);
    setPopups([]);
    setResult(null);
    setTarget(0);
    const { w, h } = sim.get();
    const fresh = freshSim(w, h, cfg);
    const n = cfg.colors;
    fresh.target = Math.floor(Math.random() * n);
    fresh.next = (fresh.target + 1 + Math.floor(Math.random() * (n - 1))) % n;
    fresh.running = true;
    setTarget(fresh.target);
    sim.set(fresh);
    setPhase("playing");
    loop.setActive(true);
    // Timed levels end when the clock runs out (hearts still apply).
    clearTimeout(roundTimer.current);
    setSecondsLeft(cfg.duration > 0 ? cfg.duration : null);
    if (cfg.duration > 0) {
      deadline.current = Date.now() + cfg.duration * 1000;
      roundTimer.current = setTimeout(endGame, cfg.duration * 1000);
    }
  };

  // "Leave the game?" freezes the rain, and a timed round's clock, until you stay.
  const onExitAsk = useCallback(
    (asking) => {
      if (asking) {
        if (phase !== "playing") return;
        pausedRef.current = true;
        setPaused(true);
        loop.setActive(false);
        if (cfg.duration > 0) {
          clearTimeout(roundTimer.current);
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
        roundTimer.current = setTimeout(endGame, left);
      }
    },
    [cfg.duration, endGame, loop, phase],
  );

  // Arrow keys on web.
  useEffect(() => {
    if (Platform.OS !== "web") return undefined;
    const down = (e) => {
      if (e.key === "ArrowLeft" || e.key === "a") keyDir.set(-1);
      if (e.key === "ArrowRight" || e.key === "d") keyDir.set(1);
    };
    const up = (e) => {
      if (["ArrowLeft", "ArrowRight", "a", "d"].includes(e.key)) keyDir.set(0);
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [keyDir]);

  const drag = usePanGesture({
    runOnJS: true,
    minDistance: 0,
    onBegin: (e) => dragX.set(e.x),
    onUpdate: (e) => dragX.set(e.x),
    onFinalize: () => dragX.set(-1),
  });

  const flashStyle = useAnimatedStyle(() => ({ opacity: flash.value * 0.35 }));
  const fieldStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));
  const controlHint =
    mode === "drag" || tiltAvailable === false ? "Drag to move Pom" : "Tilt your phone to move Pom";

  return (
    <GameStage theme={GAME.id} onExitAsk={onExitAsk}>
      <StageHeader
        title={challenge.level ? `Level ${challenge.n}` : GAME.title}
        value={score}
        best={challenge.level ? challenge.bestLabel : best}
      />
      <TargetRow
        target={target}
        warning={warning}
        lives={lives}
        maxLives={LIVES}
        secondsLeft={phase === "playing" ? secondsLeft : null}
        slow={slow}
      />

      <GestureDetector gesture={drag}>
        <Animated.View style={[{ flex: 1, marginTop: 8 }, fieldStyle]}>
          <View
            onLayout={(e) => {
              const { width, height } = e.nativeEvent.layout;
              sim.modify((s) => {
                "worklet";
                s.w = width;
                s.h = height;
                if (!s.running) s.px = width / 2;
                return s;
              });
            }}
            style={{ flex: 1, overflow: "hidden" }}
          >
            {/* The lit floor Pom stands on. */}
            <LinearGradient
              colors={["rgba(255,143,176,0)", "rgba(255,143,176,0.22)"]}
              style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 120 }}
            />
            <View
              style={{
                position: "absolute",
                left: 16,
                right: 16,
                bottom: FLOOR - 2,
                height: 2,
                borderRadius: 1,
                backgroundColor: "rgba(255,255,255,0.35)",
              }}
            />

            {Array.from({ length: POOL }, (_, i) => (
              <Drop key={i} i={i} sim={sim} />
            ))}
            <Player sim={sim} pulse={pulse} shield={shield} />
            {popups.map((p) => (
              <ScorePopup key={p.id} {...p} textColor="#FFFFFF" />
            ))}
            <Animated.View
              pointerEvents="none"
              style={[StyleSheet.absoluteFill, { backgroundColor: "#FF4D6D" }, flashStyle]}
            />

            {phase === "ready" && (
              <Animated.View
                exiting={FadeOut.duration(MOTION.base)}
                style={[
                  StyleSheet.absoluteFill,
                  { alignItems: "center", justifyContent: "center", padding: 24 },
                ]}
              >
                <StartCard
                  challenge={challenge}
                  cfg={cfg}
                  controlHint={controlHint}
                  onStart={start}
                />
              </Animated.View>
            )}
          </View>
        </Animated.View>
      </GestureDetector>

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
          title="Out of hearts!"
          game={GAME}
          score={score}
          best={best}
          result={result}
          onPlayAgain={start}
          extra={
            <Text className="mt-2 font-body-semi text-sm text-ink-mute">
              Survived {result.switches} colour switch{result.switches === 1 ? "" : "es"}
            </Text>
          }
        />
      )}
    </GameStage>
  );
}
