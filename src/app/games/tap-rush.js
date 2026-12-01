import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Text, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
  ZoomIn,
  ZoomOut,
} from "react-native-reanimated";

import { ChallengeGoal, ChallengeResult, LevelsButton } from "../../components/Challenge";
import GameHeader from "../../components/GameHeader";
import GameOverModal from "../../components/GameOverModal";
import { PrimaryButton } from "../../components/Buttons";
import GradientScreen from "../../components/GradientScreen";
import Grump from "../../components/Grump";
import Mascot from "../../components/Mascot";
import ScorePopup from "../../components/ScorePopup";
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
import { popFor, sfx } from "../../lib/sound";
import { useGameStore } from "../../store/useGameStore";
import { display } from "../../theme";

const GAME = getGame("tap-rush");
const METRIC_UNITS = { score: "pts", combo: "combo", hits: "hits" };
const ORB_COLORS = [
  ["#FF8A5B", "#FF4D4D"],
  ["#FF8CC6", "#FF3D8B"],
  ["#7FB2FF", "#3F6DFF"],
  ["#8BE04E", "#1FBF7A"],
  ["#C9A8FF", "#8A5CFF"],
];
const GOLD = ["#FFF07A", "#FFB800"];
const CLOCK = ["#9FE7FF", "#2FA8E0"];
const RAINBOW = ["#FF8A5B", "#FFD84D", "#5DD39E", "#5B8CFF", "#B26BFF"];
const RING = { golden: "#FFB800", grump: "#5B3FB5", clock: "#2FA8E0", frenzy: "#B26BFF" };

let targetId = 0;

function Orb({ target, onHit }) {
  const ring = useSharedValue(1);
  const drift = useSharedValue(0);

  useEffect(() => {
    ring.set(withTiming(0.5, { duration: target.life, easing: Easing.linear }));
    drift.set(withTiming(1, { duration: target.life, easing: Easing.linear }));
    return () => {
      cancelAnimation(ring);
      cancelAnimation(drift);
    };
  }, [ring, drift, target.life]);

  const ringStyle = useAnimatedStyle(() => ({
    transform: [{ scale: ring.value }],
    opacity: 0.35 + ring.value * 0.5,
  }));
  const moveStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: target.dx * drift.value }, { translateY: target.dy * drift.value }],
  }));

  const { size, x, y, kind, colors } = target;
  const fill =
    kind === "golden" ? GOLD : kind === "clock" ? CLOCK : kind === "frenzy" ? RAINBOW : colors;
  const inner = size * 0.64;
  return (
    <Animated.View
      style={[
        { position: "absolute", left: x - size / 2, top: y - size / 2, width: size, height: size },
        moveStyle,
      ]}
    >
      <Animated.View entering={ZoomIn} exiting={ZoomOut.duration(140)} style={{ flex: 1 }}>
        <Animated.View
          pointerEvents="none"
          style={[
            {
              position: "absolute",
              width: size,
              height: size,
              borderRadius: size / 2,
              borderWidth: 3.5,
              borderColor: RING[kind] ?? colors[1],
              borderStyle: kind === "grump" ? "dashed" : "solid",
            },
            ringStyle,
          ]}
        />
        {/* Raw responder: registers on touch-down, with no press delay. */}
        <View
          onStartShouldSetResponder={() => true}
          onResponderGrant={() => onHit(target)}
          hitSlop={10}
          style={{
            position: "absolute",
            left: (size - inner) / 2,
            top: (size - inner) / 2,
            width: inner,
            height: inner,
          }}
        >
          {kind === "grump" ? (
            <Grump size={inner} />
          ) : (
            <LinearGradient
              colors={fill}
              start={{ x: 0.2, y: 0 }}
              end={{ x: 0.8, y: 1 }}
              style={{
                flex: 1,
                borderRadius: size,
                alignItems: "center",
                justifyContent: "center",
                shadowColor: fill[fill.length - 1],
                shadowOpacity: 0.45,
                shadowRadius: 10,
                shadowOffset: { width: 0, height: 6 },
                elevation: 6,
              }}
            >
              {/* glossy highlight */}
              <View
                style={{
                  position: "absolute",
                  top: size * 0.08,
                  left: size * 0.12,
                  width: size * 0.22,
                  height: size * 0.12,
                  borderRadius: size,
                  backgroundColor: "rgba(255,255,255,0.6)",
                  transform: [{ rotate: "-30deg" }],
                }}
              />
              {kind === "golden" && <Ionicons name="star" size={size * 0.28} color="#FFFFFF" />}
              {kind === "clock" && <Ionicons name="time" size={size * 0.3} color="#FFFFFF" />}
              {kind === "frenzy" && <Ionicons name="sparkles" size={size * 0.3} color="#FFFFFF" />}
            </LinearGradient>
          )}
        </View>
      </Animated.View>
    </Animated.View>
  );
}

function Countdown({ value }) {
  return (
    <View pointerEvents="none" className="absolute inset-0 items-center justify-center">
      <Animated.Text
        key={value}
        entering={ZoomIn}
        exiting={FadeOut.duration(120)}
        style={display(150)}
      >
        {value}
      </Animated.Text>
    </View>
  );
}

function StartPanel({ onPress, challenge, extras }) {
  const pulse = useSharedValue(1);
  useEffect(() => {
    pulse.set(withRepeat(withTiming(1.06, { duration: 650 }), -1, true));
  }, [pulse]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));
  return (
    <View style={{ alignItems: "center" }}>
      <Animated.View entering={ZoomIn}>
        <Mascot variant={GAME.mascot} size={130} mood="cheer" />
      </Animated.View>
      <Text style={[display(44), { marginTop: 6 }]}>Ready?</Text>
      {challenge.level ? (
        <ChallengeGoal level={challenge.level} n={challenge.n} />
      ) : (
        <Text className="mt-2 text-center font-body-semi text-sm leading-5 text-ink-soft">
          Tap orbs before their ring closes.{"\n"}5 hits in a row raise your multiplier.
        </Text>
      )}
      {extras && (
        <View className="mt-3 flex-row flex-wrap justify-center gap-1.5">
          {[
            ["star", "#FFB800", "Gold ×5"],
            ["time", "#2FA8E0", "+3 s"],
            ["sparkles", "#B26BFF", "Frenzy ×2"],
            ["close-circle", "#5B3FB5", "Skip Grumps!"],
          ].map(([icon, color, label]) => (
            <View key={label} className="flex-row items-center rounded-full bg-white px-2.5 py-1">
              <Ionicons name={icon} size={13} color={color} />
              <Text className="ml-1 font-body-bold text-xs text-ink">{label}</Text>
            </View>
          ))}
        </View>
      )}
      <Animated.View entering={FadeIn.delay(200)}>
        <Animated.View style={[{ marginTop: 16 }, style]}>
          <PrimaryButton title="Tap to start" icon="flash" onPress={onPress} />
        </Animated.View>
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

  const [phase, setPhase] = useState("ready"); // ready | countdown | playing | over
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
    setPhase("countdown");
    [3, 2, 1].forEach((n, i) =>
      later(() => {
        setCount(n);
        haptic.select();
        sfx("tick");
      }, i * 600),
    );
    later(startPlaying, 1800);
  };

  const hit = (target) => {
    if (!live.current.delete(target.id)) return;
    setTargets((list) => list.filter((t) => t.id !== target.id));
    const s = stats.current;
    const px = target.x + target.dx / 2;
    const py = target.y + target.dy / 2;

    if (target.kind === "grump") {
      // Oops: the combo breaks and the clock loses time.
      endsAt.current -= GRUMP_PENALTY_MS;
      haptic.error();
      sfx("wrong");
      addPopup(px, py, "−2s", "#5B3FB5");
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
      addPopup(px, py, "+3s", "#2FA8E0");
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

  const barStyle = useAnimatedStyle(() => ({ width: `${bar.value * 100}%` }));
  const fieldStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));
  const mult = multiplierFor(combo);

  return (
    <GradientScreen theme={GAME.id} edges={["top", "bottom"]}>
      <GameHeader
        title={challenge.level ? `Level ${challenge.n}` : GAME.title}
        score={score}
        best={challenge.level ? challenge.bestLabel : best}
      />

      <View className="mt-4 px-5">
        <View className="mb-2 flex-row items-center justify-between">
          <Text className="font-body-black text-sm text-ink">
            ⏱ {(timeLeft / 1000).toFixed(1)}s
          </Text>
          <View className="flex-row gap-1.5">
            {frenzy && (
              <Animated.View entering={ZoomIn} exiting={FadeOut}>
                <View className="rounded-full bg-[#B26BFF] px-3 py-1">
                  <Text className="font-body-black text-xs text-white">✨ Frenzy ×2</Text>
                </View>
              </Animated.View>
            )}
            {combo >= 3 && (
              <Animated.View key={mult} entering={ZoomIn}>
                <View className="rounded-full bg-ink px-3 py-1">
                  <Text className="font-body-black text-xs text-white">
                    🔥 {combo} combo{mult > 1 ? ` · x${mult}` : ""}
                  </Text>
                </View>
              </Animated.View>
            )}
          </View>
        </View>
        <View className="h-3 overflow-hidden rounded-full bg-white/70">
          <Animated.View style={[{ height: "100%" }, barStyle]}>
            <LinearGradient
              colors={frenzy ? RAINBOW : GAME.colors}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={{ flex: 1, borderRadius: 99 }}
            />
          </Animated.View>
        </View>
      </View>

      <Animated.View style={[{ flex: 1, margin: 20, marginBottom: 12 }, fieldStyle]}>
        <View
          onStartShouldSetResponder={() => phase === "playing"}
          onResponderGrant={missTap}
          onLayout={(e) =>
            setArea({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })
          }
          style={{
            flex: 1,
            borderRadius: 32,
            backgroundColor: frenzy ? "rgba(255,240,255,0.6)" : "rgba(255,255,255,0.45)",
            borderWidth: 2,
            borderColor: frenzy ? "#D9B8FF" : "rgba(255,255,255,0.9)",
            overflow: "hidden",
          }}
        >
          {targets.map((t) => (
            <Orb key={t.id} target={t} onHit={hit} />
          ))}
          {popups.map((p) => (
            <ScorePopup key={p.id} {...p} />
          ))}

          {phase === "ready" && (
            <Animated.View
              entering={FadeIn}
              exiting={FadeOut}
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                alignItems: "center",
                justifyContent: "center",
                padding: 24,
              }}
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
    </GradientScreen>
  );
}
