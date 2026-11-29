import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Text, View } from "react-native";
import Animated, {
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  ZoomIn,
} from "react-native-reanimated";

import { PrimaryButton } from "../../components/Buttons";
import { ChallengeGoal, ChallengeResult, LevelsButton } from "../../components/Challenge";
import GameHeader from "../../components/GameHeader";
import GameOverModal from "../../components/GameOverModal";
import GradientScreen from "../../components/GradientScreen";
import Mascot from "../../components/Mascot";
import { BALLOON_DEFAULTS } from "../../games/balloons/levels";
import {
  comboMultiplier,
  createBalloonGame,
  MAX_BALLOONS,
  MAX_CHUTES,
} from "../../games/balloons/logic";
import { getGame } from "../../games/registry";
import useChallenge from "../../games/useChallenge";
import { haptic } from "../../lib/haptics";
import { popFor, sfx } from "../../lib/sound";
import { useGameStore } from "../../store/useGameStore";
import { cardShadow, display } from "../../theme";

const GAME = getGame("balloons");
const METRIC_UNITS = {
  score: "pts",
  popped: "balloons",
  rescued: "buddies",
  boings: "boings",
  combo: "combo",
};
const STEP = 1 / 60;
const GRUMP = "#6F6A93";
const GOLD = "#FFC531";
const now = () => Date.now();
const EMPTY_POSES = {
  b: new Array(MAX_BALLOONS * 2).fill(-9),
  c: new Array(MAX_CHUTES * 3).fill(-9),
  t: 0.5,
};

const metaOf = (g) => ({
  b: g.balloons.map((b) =>
    b ? { id: b.id, kind: b.kind, colour: b.colour, buddy: b.buddy, r: b.r } : null,
  ),
  c: g.chutes.map((h) => (h ? { id: h.id, buddy: h.buddy } : null)),
});

const hudOf = (g) => ({
  score: g.score,
  time: Math.ceil(g.timeLeft),
  lives: g.lives,
  combo: g.combo,
});

/** An angry little face for grumpy balloons. */
function GrumpFace({ w }) {
  const eye = w * 0.1;
  return (
    <View style={{ position: "absolute", top: w * 0.42, width: w, alignItems: "center" }}>
      <View style={{ flexDirection: "row", gap: w * 0.18 }}>
        {[1, -1].map((s) => (
          <View key={s} style={{ alignItems: "center" }}>
            <View
              style={{
                width: eye * 1.8,
                height: 3,
                borderRadius: 2,
                backgroundColor: "#2B2840",
                transform: [{ rotate: `${s * 22}deg` }],
                marginBottom: 2,
              }}
            />
            <View
              style={{ width: eye, height: eye, borderRadius: eye, backgroundColor: "#2B2840" }}
            />
          </View>
        ))}
      </View>
      <View
        style={{
          marginTop: w * 0.08,
          width: w * 0.26,
          height: w * 0.12,
          borderTopLeftRadius: w * 0.2,
          borderTopRightRadius: w * 0.2,
          borderWidth: 3,
          borderBottomWidth: 0,
          borderColor: "#2B2840",
        }}
      />
    </View>
  );
}

/** One balloon slot: drawn from `info`, positioned from the shared poses. */
function Balloon({ slot, info, poses, W }) {
  const r = (info?.r ?? 0.08) * W;
  const w = r * 2;
  const h = r * 2.3;
  const style = useAnimatedStyle(() => {
    const p = poses.value.b;
    return {
      transform: [{ translateX: p[slot * 2] * W - r }, { translateY: p[slot * 2 + 1] * W - h / 2 }],
    };
  });
  if (!info) return null;
  const colour = info.kind === "grump" ? GRUMP : info.kind === "gold" ? GOLD : info.colour;
  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: "absolute", left: 0, top: 0, width: w, alignItems: "center" }, style]}
    >
      <View
        style={{
          width: w,
          height: h,
          borderTopLeftRadius: w / 2,
          borderTopRightRadius: w / 2,
          borderBottomLeftRadius: w * 0.46,
          borderBottomRightRadius: w * 0.46,
          backgroundColor: colour,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <View
          style={{
            position: "absolute",
            left: w * 0.2,
            top: h * 0.14,
            width: w * 0.2,
            height: h * 0.26,
            borderRadius: w,
            backgroundColor: "rgba(255,255,255,0.55)",
            transform: [{ rotate: "20deg" }],
          }}
        />
        {info.kind === "grump" && <GrumpFace w={w} />}
        {info.kind === "gold" && <Ionicons name="star" size={w * 0.5} color="#FFFFFF" />}
      </View>
      <View
        style={{
          width: w * 0.16,
          height: w * 0.16,
          marginTop: -w * 0.06,
          backgroundColor: colour,
          transform: [{ rotate: "45deg" }],
        }}
      />
      <View style={{ width: 1.5, height: r * 0.7, backgroundColor: "rgba(40,40,70,0.45)" }} />
      {info.kind === "buddy" && (
        <View style={{ marginTop: -r * 0.12 }}>
          <Mascot variant={info.buddy} size={r * 1.35} mood="wow" animated={false} />
        </View>
      )}
    </Animated.View>
  );
}

/** A freed buddy under a little parachute; it bounces off the trampoline. */
function Chute({ slot, info, poses, W }) {
  const size = W * 0.12;
  const style = useAnimatedStyle(() => {
    const p = poses.value.c;
    const state = p[slot * 3 + 2];
    const y = p[slot * 3 + 1];
    return {
      opacity: state === 2 ? 0.75 : 1,
      transform: [
        { translateX: p[slot * 3] * W - size / 2 },
        { translateY: y * W - size * 1.4 },
        { rotate: state === 1 ? `${(y * 900) % 360}deg` : "0deg" },
      ],
    };
  });
  const canopy = useAnimatedStyle(() => ({ opacity: poses.value.c[slot * 3 + 2] === 0 ? 1 : 0 }));
  if (!info) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: "absolute", left: 0, top: 0, width: size, alignItems: "center" }, style]}
    >
      <Animated.View style={[{ alignItems: "center" }, canopy]}>
        <View
          style={{
            width: size * 1.3,
            height: size * 0.6,
            borderTopLeftRadius: size,
            borderTopRightRadius: size,
            borderBottomLeftRadius: size * 0.12,
            borderBottomRightRadius: size * 0.12,
            backgroundColor: "#FF8FB1",
            overflow: "hidden",
            flexDirection: "row",
            justifyContent: "center",
          }}
        >
          <View style={{ width: size * 0.32, backgroundColor: "#FFFFFF" }} />
        </View>
        <View style={{ flexDirection: "row", gap: size * 0.5 }}>
          <View style={{ width: 1.5, height: size * 0.3, backgroundColor: "#8A8AA8" }} />
          <View style={{ width: 1.5, height: size * 0.3, backgroundColor: "#8A8AA8" }} />
        </View>
      </Animated.View>
      <Mascot variant={info.buddy} size={size} mood="cheer" animated={false} />
    </Animated.View>
  );
}

function Trampoline({ poses, W, width, top }) {
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: poses.value.t * W - width / 2 }],
  }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: "absolute", left: 0, top, width, alignItems: "center" }, style]}
    >
      <View
        style={{
          width,
          height: 12,
          borderRadius: 8,
          backgroundColor: "#4F7BFF",
          borderWidth: 3,
          borderColor: "#FFFFFF",
        }}
      />
      <View style={{ width: width * 0.8, flexDirection: "row", justifyContent: "space-between" }}>
        <View style={{ width: 5, height: 14, borderRadius: 3, backgroundColor: "#3A4A7A" }} />
        <View style={{ width: 5, height: 14, borderRadius: 3, backgroundColor: "#3A4A7A" }} />
      </View>
    </Animated.View>
  );
}

/** A pop: a burst ring and the points it scored. */
function PopFx({ fx, W }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withTiming(1, { duration: 520 }));
  }, [t]);
  const ring = useAnimatedStyle(() => ({
    opacity: 1 - t.value,
    transform: [{ scale: 0.4 + t.value * 1.1 }],
  }));
  const label = useAnimatedStyle(() => ({
    opacity: 1 - t.value * t.value,
    transform: [{ translateY: -t.value * 40 }],
  }));
  const size = W * 0.2;
  const x = fx.x * W;
  const y = fx.y * W;
  return (
    <View
      pointerEvents="none"
      style={{ position: "absolute", left: x - size / 2, top: y - size / 2 }}
    >
      <Animated.View
        style={[
          {
            width: size,
            height: size,
            borderRadius: size,
            borderWidth: 4,
            borderStyle: "dashed",
            borderColor: fx.colour,
          },
          ring,
        ]}
      />
      {fx.text ? (
        <Animated.View
          style={[
            { position: "absolute", width: size * 2, left: -size / 2, top: size * 0.2 },
            label,
          ]}
        >
          <Text
            className="text-center font-body-black"
            style={{ fontSize: 18, color: fx.textColour ?? "#1A1A40" }}
          >
            {fx.text}
          </Text>
        </Animated.View>
      ) : null}
    </View>
  );
}

function StartCard({ onPress, challenge }) {
  const pulse = useSharedValue(1);
  useEffect(() => {
    pulse.set(withRepeat(withTiming(1.06, { duration: 650 }), -1, true));
  }, [pulse]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));
  return (
    <View className="items-center px-6">
      <Animated.View entering={ZoomIn.duration(320)}>
        <Mascot variant={GAME.mascot} size={110} mood="cheer" />
      </Animated.View>
      <Text style={[display(40), { marginTop: 6 }]}>Pop pop pop!</Text>
      {challenge.level ? (
        <ChallengeGoal level={challenge.level} n={challenge.n} />
      ) : (
        <Text className="mt-2 text-center font-body-semi text-sm leading-5 text-ink-soft">
          Tap balloons to pop them. Freed buddies float down:{"\n"}land them on the trampoline for a
          bonus!{"\n"}Don&apos;t pop the grumpy grey ones.
        </Text>
      )}
      <Animated.View entering={FadeIn.delay(200)}>
        <Animated.View style={[{ marginTop: 16 }, style]}>
          <PrimaryButton title="Let's pop!" icon="balloon" onPress={onPress} />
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
export default function BalloonsScreen() {
  const { level } = useLocalSearchParams();
  return <BalloonParty key={level ?? "endless"} />;
}

function BalloonParty() {
  const best = useGameStore((s) => s.best[GAME.id]);
  const recordGame = useGameStore((s) => s.recordGame);
  const challenge = useChallenge(GAME.id);
  const levelConfig = challenge.level?.config;
  const cfg = useMemo(() => ({ ...BALLOON_DEFAULTS, ...(levelConfig ?? {}) }), [levelConfig]);

  const [phase, setPhase] = useState("ready"); // ready | play | over
  const [area, setArea] = useState(null);
  const [meta, setMeta] = useState(null);
  const [hud, setHud] = useState(null);
  const [fx, setFx] = useState([]);
  const [result, setResult] = useState(null);
  const [stats, setStats] = useState(null);
  const game = useRef(null);
  const poses = useSharedValue(EMPTY_POSES);
  const fxId = useRef(1);

  const finish = useCallback(() => {
    const g = game.current;
    const s = g.stats();
    setStats(s);
    setPhase("over");
    setTimeout(() => {
      if (challenge.level) {
        setResult({ ...challenge.complete(s, {}), challenge: true });
        return;
      }
      const outcome = recordGame(GAME.id, s.score, { xp: 10 + Math.round(s.score / 40) });
      setResult(outcome);
    }, 800);
  }, [challenge, recordGame]);

  /** Sounds, haptics and effects for what just happened. */
  const react = useCallback((events) => {
    const add = [];
    for (const e of events) {
      if (e.type === "pop") {
        sfx(e.kind === "gold" ? "powerup" : popFor(Math.min(4, comboMultiplier(e.combo))));
        haptic.tap();
        const mult = comboMultiplier(e.combo);
        add.push({
          id: fxId.current++,
          x: e.x,
          y: e.y,
          colour: e.kind === "gold" ? GOLD : e.colour,
          text: `+${e.points}${mult > 1 ? ` ×${mult}` : ""}`,
        });
      } else if (e.type === "grump") {
        sfx("wrong");
        haptic.error();
        add.push({
          id: fxId.current++,
          x: e.x,
          y: e.y,
          colour: GRUMP,
          text: "Grr! 💔",
          textColour: "#E8456E",
        });
      } else if (e.type === "boing") {
        sfx("jump");
        haptic.success();
        add.push({
          id: fxId.current++,
          x: e.x,
          y: e.y - 0.08,
          colour: "#4F7BFF",
          text: `Boing! +${e.points}`,
          textColour: "#2F5BE0",
        });
      } else if (e.type === "plop") {
        sfx("land");
      } else if (e.type === "escape") {
        sfx("whoosh");
      }
    }
    if (add.length) {
      setFx((list) => [...list.slice(-12), ...add]);
      const ids = new Set(add.map((a) => a.id));
      setTimeout(() => setFx((list) => list.filter((f) => !ids.has(f.id))), 650);
    }
  }, []);

  // The loop: fixed 60 Hz steps, poses into the shared value, React only on changes.
  useEffect(() => {
    if (phase !== "play") return undefined;
    const g = game.current;
    let raf = 0;
    let last = now();
    let acc = 0;
    let version = -1;
    let hudKey = "";
    const tick = () => {
      const t = now();
      acc += Math.min(0.1, (t - last) / 1000);
      last = t;
      while (acc >= STEP && !g.over) {
        g.step(STEP);
        acc -= STEP;
      }
      const b = new Array(MAX_BALLOONS * 2);
      g.balloons.forEach((o, i) => {
        b[i * 2] = o ? o.x : -9;
        b[i * 2 + 1] = o ? o.y : -9;
      });
      const c = new Array(MAX_CHUTES * 3);
      g.chutes.forEach((o, i) => {
        c[i * 3] = o ? o.x : -9;
        c[i * 3 + 1] = o ? o.y : -9;
        c[i * 3 + 2] = o ? (o.state === "fall" ? 0 : o.state === "boing" ? 1 : 2) : 0;
      });
      poses.set({ b, c, t: g.trampoline.x });
      if (g.version !== version) {
        version = g.version;
        setMeta(metaOf(g));
      }
      const h = hudOf(g);
      const key = `${h.score}|${h.time}|${h.lives}|${h.combo}`;
      if (key !== hudKey) {
        hudKey = key;
        setHud(h);
      }
      const events = g.drain();
      if (events.length) react(events);
      if (g.over) {
        finish();
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, poses, react, finish]);

  const start = () => {
    if (!area) return;
    game.current = createBalloonGame(cfg, (now() % 100000) + 1, area.h / area.w);
    poses.set(EMPTY_POSES);
    setMeta(metaOf(game.current));
    setHud(hudOf(game.current));
    setFx([]);
    setResult(null);
    setStats(null);
    sfx("go");
    setPhase("play");
  };

  const tapAt = (e) => {
    const g = game.current;
    if (phase !== "play" || !g || !area) return;
    const { locationX, locationY } = e.nativeEvent;
    const res = g.popAt(locationX / area.w, locationY / area.w);
    if (res?.type === "miss" && res.broke) {
      haptic.select();
      sfx("select");
    }
  };

  const W = area?.w ?? 0;
  const lowOnTime = hud && hud.time <= 10;

  return (
    <GradientScreen theme={GAME.id} edges={["top", "bottom"]}>
      <GameHeader
        title={challenge.level ? `Level ${challenge.n}` : "Balloons"}
        score={hud?.score ?? 0}
        best={challenge.level ? challenge.bestLabel : best}
      />

      {phase !== "ready" && hud && (
        <View className="mt-3 flex-row items-center justify-between px-5">
          <View
            style={cardShadow}
            className="flex-row items-center rounded-full bg-white px-3 py-1.5"
          >
            <Ionicons name="time" size={16} color={lowOnTime ? "#E8456E" : "#1A1A40"} />
            <Text
              className="ml-1 font-body-black text-sm"
              style={{ color: lowOnTime ? "#E8456E" : "#1A1A40" }}
            >
              {hud.time}s
            </Text>
          </View>
          {hud.combo >= 2 ? (
            <Animated.View key={hud.combo} entering={ZoomIn.duration(160)}>
              <View className="rounded-full px-3 py-1.5" style={{ backgroundColor: "#FF6B8B" }}>
                <Text className="font-body-black text-sm text-white">
                  Combo {hud.combo}
                  {comboMultiplier(hud.combo) > 1 ? ` · ×${comboMultiplier(hud.combo)}` : ""}
                </Text>
              </View>
            </Animated.View>
          ) : (
            <View />
          )}
          <View style={cardShadow} className="rounded-full bg-white px-3 py-1.5">
            <Text className="font-body-black text-sm">
              {"❤️".repeat(Math.max(0, hud.lives))}
              {"🤍".repeat(Math.max(0, cfg.lives - hud.lives))}
            </Text>
          </View>
        </View>
      )}

      <View
        style={{ flex: 1, marginTop: 10, overflow: "hidden" }}
        onLayout={(e) => setArea({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
        onStartShouldSetResponder={() => phase === "play"}
        onResponderGrant={tapAt}
        accessibilityLabel="Sky"
      >
        {/* clouds and grass */}
        {area && (
          <View
            pointerEvents="none"
            style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
          >
            {[
              [0.08, 0.12, 0.3],
              [0.62, 0.3, 0.36],
              [0.25, 0.62, 0.26],
              [0.7, 0.85, 0.3],
            ].map(([x, y, s], i) => (
              <View
                key={i}
                style={{
                  position: "absolute",
                  left: x * W,
                  top: y * area.h * 0.8,
                  width: s * W,
                  height: s * W * 0.36,
                  borderRadius: W,
                  backgroundColor: "rgba(255,255,255,0.7)",
                }}
              />
            ))}
            <View
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                bottom: 0,
                height: 0.08 * W,
                backgroundColor: "#7BD66B",
                borderTopLeftRadius: 18,
                borderTopRightRadius: 18,
              }}
            />
          </View>
        )}

        {phase === "ready" ? (
          <View style={{ flex: 1, justifyContent: "center" }}>
            <StartCard onPress={start} challenge={challenge} />
          </View>
        ) : (
          area &&
          meta && (
            <>
              <Trampoline poses={poses} W={W} width={cfg.tramp * W} top={area.h - 0.08 * W - 8} />
              {meta.b.map((info, i) => (
                <Balloon key={info ? info.id : `b${i}`} slot={i} info={info} poses={poses} W={W} />
              ))}
              {meta.c.map((info, i) => (
                <Chute key={info ? info.id : `c${i}`} slot={i} info={info} poses={poses} W={W} />
              ))}
              {fx.map((f) => (
                <PopFx key={f.id} fx={f} W={W} />
              ))}
            </>
          )
        )}
        {phase === "over" && (
          <Animated.View
            entering={ZoomIn.duration(260)}
            exiting={FadeOut}
            pointerEvents="none"
            style={{ position: "absolute", top: "35%", left: 0, right: 0, alignItems: "center" }}
          >
            <Text style={display(44)}>{hud?.lives > 0 ? "Time's up!" : "Out of hearts!"}</Text>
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
          title={hud?.lives > 0 ? "Party's over!" : "Out of hearts!"}
          game={GAME}
          score={stats?.score ?? 0}
          best={best}
          result={result}
          onPlayAgain={start}
          extra={
            stats && (
              <Text className="mt-2 font-body-semi text-sm text-ink-mute">
                {stats.popped} popped · {stats.rescued} buddies saved · {stats.boings} boings · best
                combo {stats.combo}
              </Text>
            )
          }
        />
      )}
    </GradientScreen>
  );
}
