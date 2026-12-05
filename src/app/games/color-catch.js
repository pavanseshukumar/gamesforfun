import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams } from "expo-router";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, {
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useFrameCallback,
  useSharedValue,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { ChallengeResult } from "../../components/Challenge";
import GameOverModal from "../../components/GameOverModal";
import Mascot from "../../components/Mascot";
import ScorePopup from "../../components/ScorePopup";
import GameStage from "../../components/stage/GameStage";
import { CardLegend, CardText, StartCard } from "../../components/stage/StageCard";
import { StageHeader, WARN } from "../../components/stage/StageHud";
import { display, FONTS } from "../../theme";
import { COLOR_CATCH_DEFAULTS } from "../../games/colorCatch/levels";
import { getGame } from "../../games/registry";
import useChallenge from "../../games/useChallenge";
import { haptic } from "../../lib/haptics";
import { DURATION as MOTION, settle } from "../../lib/motion";
import { popFor, sfx } from "../../lib/sound";
import { useGameStore } from "../../store/useGameStore";

const GAME = getGame("color-catch");
// Every colour has its own symbol too, so the game never relies on colour alone.
const PALETTE = [
  { color: "#FF4D6D", name: "Red", icon: "heart" },
  { color: "#3F8CFF", name: "Blue", icon: "water" },
  { color: "#2BD67B", name: "Green", icon: "leaf" },
  { color: "#FFB800", name: "Yellow", icon: "sunny" },
];
const COLORS = PALETTE.map((p) => p.color);
const R = 20; // drop radius
const BASKET_W = 104;
const PLAYER_H = 118; // mascot + basket height
const FLOOR = 14; // the lit floor strip Pom stands on
const GRACE_S = 0.7; // after a switch, the old colour is still safe to catch this long
const COMBO_EVERY = 8; // right catches in a row per extra point
const DRAG_GAIN = 1.2; // Pom moves a little further than your finger
const METRIC_UNITS = { score: "pts", catches: "catches", switches: "switches" };

// Drop kinds
const DROP = 0;
const STAR = 1; // grants a shield
const CLOCK = 2; // slows time for a moment

// The sprite pool: each slot always draws the same thing (a colour, or a
// power-up), so a sprite only ever animates its position.
const PER_COLOUR = 5;
const SLOTS = [
  ...PALETTE.flatMap((_, c) => Array.from({ length: PER_COLOUR }, () => ({ k: DROP, c }))),
  { k: STAR, c: 0 },
  { k: STAR, c: 0 },
  { k: CLOCK, c: 0 },
  { k: CLOCK, c: 0 },
];
const POOL = SLOTS.length;

const freshDrops = () => SLOTS.map(({ k, c }) => ({ a: 0, x: 0, y: 0, v: 0, c, k }));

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
  prev: -1,
  next: 1,
  targetT: 0,
  graceT: 0,
  warned: false,
  slowT: 0,
  drops: freshDrops(),
});

/** A colour orb with its symbol: the target, the next colour, the basket badge. */
function Orb({ index, size }) {
  const { color, icon } = PALETTE[index];
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color,
        borderWidth: Math.max(2, size * 0.07),
        borderColor: "rgba(255,255,255,0.9)",
        alignItems: "center",
        justifyContent: "center",
        shadowColor: color,
        shadowOpacity: 0.8,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 0 },
        elevation: 4,
      }}
    >
      <Ionicons name={icon} size={size * 0.5} color="#FFFFFF" />
    </View>
  );
}

/** One sprite of the pool: a glowing drop with its colour's symbol, or a power-up orb. */
const Drop = memo(function Drop({ i, sim }) {
  const { k, c } = SLOTS[i];
  const style = useAnimatedStyle(() => {
    const d = sim.value.drops[i];
    if (!d.a) return { opacity: 0, transform: [{ translateX: -200 }, { translateY: -200 }] };
    const wobble = 1 + 0.05 * Math.sin(sim.value.t * 9 + i);
    return {
      opacity: 1,
      transform: [{ translateX: d.x - R }, { translateY: d.y - R }, { scale: wobble }],
    };
  });
  const drop = k === DROP;
  const fill = drop ? COLORS[c] : k === STAR ? "#FFD84D" : "#FFFFFF";
  const icon = drop ? PALETTE[c].icon : k === STAR ? "shield" : "hourglass";
  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: "absolute", left: 0, top: 0, width: R * 2, height: R * 2 }, style]}
    >
      <View
        style={{
          position: "absolute",
          width: R * 2,
          height: R * 2,
          borderRadius: R,
          // A teardrop: one sharp corner, turned to point up.
          borderTopLeftRadius: drop ? 4 : R,
          transform: drop ? [{ rotate: "45deg" }] : undefined,
          backgroundColor: fill,
          borderWidth: drop ? 0 : 2,
          borderColor: "rgba(255,255,255,0.9)",
          shadowColor: fill,
          shadowOpacity: 0.8,
          shadowRadius: 10,
          shadowOffset: { width: 0, height: 0 },
          elevation: 6,
        }}
      />
      <View
        style={[
          StyleSheet.absoluteFill,
          { alignItems: "center", justifyContent: "center", paddingTop: drop ? 5 : 0 },
        ]}
      >
        <Ionicons
          name={icon}
          size={drop ? R * 0.95 : R}
          color={k === CLOCK ? "#3F8CFF" : "#FFFFFF"}
        />
      </View>
    </Animated.View>
  );
});

function Player({ sim, pulse, shield, target, mood }) {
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
        <Mascot variant={GAME.mascot} size={84} mood={mood} />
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
              alignItems: "center",
              justifyContent: "center",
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
              height: 5,
              borderRadius: 3,
              backgroundColor: "rgba(255,255,255,0.4)",
            }}
          />
          <Ionicons name={PALETTE[target].icon} size={18} color="#FFFFFF" />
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

/** Hearts on the left; slow-mo, the clock and the combo on the right. */
function StatusRow({ lives, maxLives, secondsLeft, slow, streak }) {
  const mult = 1 + Math.floor(streak / COMBO_EVERY);
  return (
    <View className="mt-1 flex-row items-center justify-between px-4">
      <View className="flex-row items-center">
        {Array.from({ length: maxLives }, (_, i) => (
          <Ionicons
            key={i}
            name="heart"
            size={18}
            color={i < lives ? "#FF4D6D" : "rgba(255,255,255,0.18)"}
            style={{ marginRight: 2 }}
          />
        ))}
      </View>
      <View className="flex-row items-center gap-1.5">
        {slow && (
          <Animated.View entering={FadeIn.duration(MOTION.base)} exiting={FadeOut}>
            <View className="flex-row items-center rounded-full bg-white/10 px-2.5 py-1">
              <Ionicons name="hourglass" size={12} color="#8FB8FF" />
              <Text className="ml-1 font-body-black text-xs text-white">Slow-mo</Text>
            </View>
          </Animated.View>
        )}
        {mult > 1 && (
          <Animated.View key={mult} entering={FadeIn.duration(MOTION.base)}>
            <View className="flex-row items-center rounded-full bg-white/10 px-2.5 py-1">
              <Ionicons name="flame" size={12} color="#FFB800" />
              <Text className="ml-0.5 font-body-black text-xs text-white">×{mult}</Text>
            </View>
          </Animated.View>
        )}
        {secondsLeft != null && (
          <View className="flex-row items-center rounded-full bg-white/10 px-2.5 py-1">
            <Ionicons
              name="time"
              size={12}
              color={secondsLeft <= 5 ? WARN : "rgba(255,255,255,0.7)"}
            />
            <Text
              className="ml-1 font-body-black text-xs"
              style={{ color: secondsLeft <= 5 ? WARN : "#FFFFFF" }}
            >
              {secondsLeft}s
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}

/**
 * The colour to catch, big and central, with a bar that drains until the next
 * switch; shortly before it, the coming colour appears and the bar takes its colour.
 */
function TargetBanner({ target, next, sim }) {
  const bar = useAnimatedStyle(() => {
    const s = sim.value;
    const f = s.running ? Math.max(0, 1 - s.targetT / s.switchEvery) : 1;
    return { width: `${f * 100}%` };
  });
  const { name } = PALETTE[target];
  return (
    <View className="mt-2 items-center">
      <View className="flex-row items-center rounded-full bg-white/10 py-1.5 pl-1.5 pr-5">
        <Animated.View key={target} entering={FadeIn.duration(MOTION.base)}>
          <Orb index={target} size={44} />
        </Animated.View>
        <View className="ml-3">
          <Text
            style={{
              fontFamily: FONTS.black,
              fontSize: 11,
              letterSpacing: 1.4,
              color: "rgba(255,255,255,0.6)",
            }}
          >
            CATCH
          </Text>
          <Text style={[display(24), { color: "#FFFFFF", marginTop: -4 }]}>{name}</Text>
        </View>
        {next != null && (
          <Animated.View
            key={next}
            entering={FadeIn.duration(MOTION.base)}
            exiting={FadeOut.duration(MOTION.fast)}
          >
            <View className="ml-4 items-center">
              <Text
                style={{
                  fontFamily: FONTS.black,
                  fontSize: 10,
                  letterSpacing: 1.2,
                  color: "#FFD84D",
                }}
              >
                NEXT
              </Text>
              <Orb index={next} size={26} />
            </View>
          </Animated.View>
        )}
      </View>
      <View className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10" style={{ width: 170 }}>
        <Animated.View
          style={[
            {
              height: "100%",
              borderRadius: 99,
              backgroundColor: next != null ? COLORS[next] : COLORS[target],
            },
            bar,
          ]}
        />
      </View>
    </View>
  );
}

const LEGEND = [
  {
    key: "shield",
    icon: (
      <View className="h-6 w-6 items-center justify-center rounded-full bg-[#FFD84D]">
        <Ionicons name="shield" size={13} color="#FFFFFF" />
      </View>
    ),
    text: "Shield",
  },
  {
    key: "slow",
    icon: (
      <View className="h-6 w-6 items-center justify-center rounded-full bg-white">
        <Ionicons name="hourglass" size={13} color="#3F8CFF" />
      </View>
    ),
    text: "Slow-mo",
  },
];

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

  const [phase, setPhase] = useState("ready"); // ready | playing | over
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(LIVES);
  const [target, setTarget] = useState(0);
  const [warning, setWarning] = useState(null); // upcoming colour index
  const [streak, setStreak] = useState(0);
  const [mood, setMood] = useState("cheer"); // Pom: cheer, or "wow" after a wrong catch
  const moodTimer = useRef(null);
  const [shield, setShield] = useState(false);
  const [slow, setSlow] = useState(false);
  const [popups, setPopups] = useState([]);
  const [result, setResult] = useState(null);

  const sim = useSharedValue(freshSim(360, 600));
  const dragX = useSharedValue(-1); // where a drag wants Pom (-1: not dragging)
  const grabX = useSharedValue(0); // finger x when the drag (re)based
  const grabP = useSharedValue(0); // Pom's x at that moment
  const keyDir = useSharedValue(0);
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

      // Movement: drag wins, then the keyboard (web).
      if (dragX.value >= 0) s.px += (dragX.value - s.px) * Math.min(1, dt * 24);
      else if (keyDir.value !== 0) s.px += keyDir.value * 560 * dt;
      s.px = Math.max(margin, Math.min(s.w - margin, s.px));

      // Target colour rotation, with a warning shortly before each switch.
      s.targetT += dt;
      if (!s.warned && s.targetT > s.switchEvery - 1.6) {
        s.warned = true;
        scheduleOnRN(emit, "warn", s.next);
      }
      if (s.graceT > 0) s.graceT -= dt;
      if (s.targetT >= s.switchEvery) {
        s.prev = s.target;
        s.target = s.next;
        s.graceT = GRACE_S;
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
        const roll = Math.random();
        const k = s.powerups && roll < 0.05 ? STAR : s.powerups && roll < 0.09 ? CLOCK : DROP;
        let c = s.target;
        if (Math.random() > s.targetShare) {
          c = Math.floor(Math.random() * (s.nColors - 1));
          if (c >= s.target) c += 1;
        }
        // Use a free sprite that draws this drop (if all are busy, skip this one).
        for (let i = 0; i < POOL; i++) {
          const d = s.drops[i];
          if (d.a) continue;
          if (d.k !== k || (k === DROP && d.c !== c)) continue;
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
          // Packed event code: kind, then 1 = the target colour, 2 = the old one
          // just after a switch (safe), 0 = wrong; then its colour.
          const hit = d.c === s.target ? 10 : s.graceT > 0 && d.c === s.prev ? 20 : 0;
          scheduleOnRN(emit, "catch", d.k * 100 + hit + d.c, d.x);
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
  useEffect(
    () => () => {
      clearTimeout(roundTimer.current);
      clearTimeout(moodTimer.current);
    },
    [],
  );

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
        const hit = Math.floor(a / 10) % 10;
        const good = hit === 1;
        const safe = hit === 2;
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
          setStreak(r.streak);
          haptic.tap();
          sfx(mult === 1 ? "catch" : popFor(mult));
          addPopup(b, `+${mult}`, color);
        } else if (safe) {
          // The colour just changed: the old one doesn't count against you.
          haptic.select();
          sfx("select");
          addPopup(b, "Phew!", color);
        } else if (r.shield) {
          r.shield = false;
          setShield(false);
          r.streak = 0;
          setStreak(0);
          haptic.medium();
          sfx("shield");
          addPopup(b, "BLOCKED", "#FFB800");
        } else {
          r.streak = 0;
          setStreak(0);
          r.lives--;
          setMood("wow");
          clearTimeout(moodTimer.current);
          moodTimer.current = setTimeout(() => setMood("cheer"), 800);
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
    setStreak(0);
    setMood("cheer");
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

  // Drag anywhere on the field: Pom follows the finger's movement (not its
  // position), so the finger never hides the basket. Runs on the UI thread.
  const drag = usePanGesture({
    minDistance: 0,
    onBegin: (e) => {
      "worklet";
      const px = sim.value.px;
      grabX.set(e.absoluteX);
      grabP.set(px);
      dragX.set(px);
    },
    onUpdate: (e) => {
      "worklet";
      const lo = BASKET_W / 2 + 14;
      const hi = sim.value.w - lo;
      let want = grabP.value + (e.absoluteX - grabX.value) * DRAG_GAIN;
      // Past an edge, start again from here so coming back responds at once.
      if (want < lo || want > hi) {
        want = Math.max(lo, Math.min(hi, want));
        grabX.set(e.absoluteX);
        grabP.set(want);
      }
      dragX.set(want);
    },
    onFinalize: () => {
      "worklet";
      dragX.set(-1);
    },
  });

  const flashStyle = useAnimatedStyle(() => ({ opacity: flash.value * 0.35 }));
  const fieldStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));

  return (
    <GameStage theme={GAME.id} confirmExit={phase !== "ready"} onExitAsk={onExitAsk}>
      <StageHeader
        title={challenge.level ? `Level ${challenge.n}` : GAME.title}
        value={score}
        best={challenge.level ? challenge.bestLabel : best}
      />
      <StatusRow
        lives={lives}
        maxLives={LIVES}
        secondsLeft={phase === "playing" ? secondsLeft : null}
        slow={slow}
        streak={streak}
      />
      <TargetBanner target={target} next={warning} sim={sim} />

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
            {/* The lit floor Pom stands on, glowing in the colour to catch. */}
            <Animated.View
              key={target}
              entering={FadeIn.duration(MOTION.slow)}
              exiting={FadeOut.duration(MOTION.slow)}
              pointerEvents="none"
              style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 160 }}
            >
              <LinearGradient
                colors={[`${COLORS[target]}00`, `${COLORS[target]}3D`]}
                style={{ flex: 1 }}
              />
            </Animated.View>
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
            <Player sim={sim} pulse={pulse} shield={shield} target={target} mood={mood} />
            {popups.map((p) => (
              <ScorePopup key={p.id} {...p} textColor="#FFFFFF" />
            ))}
            <Animated.View
              pointerEvents="none"
              style={[StyleSheet.absoluteFill, { backgroundColor: "#FF4D6D" }, flashStyle]}
            />
          </View>
        </Animated.View>
      </GestureDetector>

      {phase === "ready" && (
        <StartCard
          theme={GAME.id}
          gameId={GAME.id}
          mascot={GAME.mascot}
          title="Color Catch"
          challenge={challenge}
          onStart={start}
          startIcon="color-palette"
        >
          <CardText>
            Catch only the colour on Pom&apos;s basket. It changes every {cfg.switchEvery}s: the bar
            shows when, and the next colour pops up first. A wrong one costs a heart.
          </CardText>
          <CardLegend items={LEGEND} />
          <View className="mt-3 flex-row items-center rounded-full bg-white/10 px-3.5 py-1.5">
            <Ionicons name="hand-left-outline" size={14} color="#FFFFFF" />
            <Text className="ml-1.5 font-body-bold text-xs text-white">
              Drag anywhere to move Pom
            </Text>
          </View>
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
