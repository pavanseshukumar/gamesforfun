import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Text, View } from "react-native";
import Animated, {
  FadeIn,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from "react-native-reanimated";

import { PrimaryButton } from "../../components/Buttons";
import { ChallengeGoal, ChallengeResult, LevelsButton } from "../../components/Challenge";
import GameHeader from "../../components/GameHeader";
import GameOverModal from "../../components/GameOverModal";
import GradientScreen from "../../components/GradientScreen";
import Mascot from "../../components/Mascot";
import { MASCOTS } from "../../games/buddies";
import { PARADE_DEFAULTS } from "../../games/parade/levels";
import { createParade, DANCERS } from "../../games/parade/logic";
import { getGame } from "../../games/registry";
import useChallenge from "../../games/useChallenge";
import { haptic } from "../../lib/haptics";
import { DURATION, settle } from "../../lib/motion";
import { sfx } from "../../lib/sound";
import { useGameStore } from "../../store/useGameStore";
import { cardShadow, display, FONTS, INK } from "../../theme";

const GAME = getGame("parade");
const METRIC_UNITS = { rounds: "rounds", longest: "steps", score: "pts" };
const GAP = 14;
const RIM = 5;
const HAIRLINE = "#F1EEF6";
const DANGER = "#D93B3F";
/** Each pad's note. */
const NOTES = ["pop1", "pop2", "pop3", "pop4", "tick", "star"];

/** What the status card says, with its icon. */
const STATUS = {
  watch: { icon: "eye", title: "Watch the dance" },
  reverse: { icon: "eye", title: "Watch, then tap it backwards" },
  play: { icon: "hand-left", title: "Your turn!" },
  cleared: { icon: "sparkles", title: "Round cleared!" },
  oops: { icon: "refresh", title: "Oops! Watch again" },
  over: { icon: "musical-note", title: "The parade stopped" },
};

const snap = (p) => ({
  round: p.round,
  longest: p.longest,
  score: p.score,
  lives: p.lives,
  progress: p.progress,
  length: p.length,
  order: p.order,
});

/** A soft white light pool bleeding off a corner (the Light Pool Rule). */
function LightPool({ size, top, right, opacity }) {
  return (
    <View
      pointerEvents="none"
      style={{
        position: "absolute",
        top,
        right,
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: `rgba(255,255,255,${opacity})`,
      }}
    />
  );
}

/**
 * One buddy on its pad: a gradient window in the buddy's own colour inside a
 * white rim. When it dances the window brightens and the buddy steps up.
 */
function Pad({ pad, size, lit, dim, miss, onTap, enabled }) {
  const glow = useSharedValue(0);
  const wrong = useSharedValue(0);
  useEffect(() => {
    glow.set(settle(lit ? 1 : 0, lit ? DURATION.fast : DURATION.base));
  }, [lit, glow]);
  useEffect(() => {
    if (!miss) return;
    wrong.set(withSequence(withTiming(1, { duration: 0 }), settle(0, 700)));
  }, [miss, wrong]);

  const padStyle = useAnimatedStyle(() => ({
    opacity: dim ? 0.6 + 0.4 * glow.value : 1,
    transform: [{ scale: 1 + 0.05 * glow.value }],
  }));
  const buddyStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -size * 0.1 * glow.value }],
  }));
  const glowStyle = useAnimatedStyle(() => ({ opacity: glow.value }));
  const wrongStyle = useAnimatedStyle(() => ({ opacity: wrong.value * 0.55 }));

  const buddy = DANCERS[pad];
  const c = MASCOTS[buddy];
  const inner = size - RIM * 2;
  const radius = Math.round(size * 0.24);
  return (
    <View
      onStartShouldSetResponder={() => enabled}
      onResponderGrant={() => onTap(pad)}
      accessibilityRole="button"
      accessibilityLabel={`${c.name}'s pad`}
    >
      <Animated.View style={padStyle}>
        <View
          style={[
            cardShadow,
            {
              width: size,
              height: size,
              borderRadius: radius,
              padding: RIM,
              backgroundColor: "#FFFFFF",
            },
          ]}
        >
          <LinearGradient
            colors={[c.light, c.base]}
            start={{ x: 0.1, y: 0 }}
            end={{ x: 0.9, y: 1 }}
            style={{
              width: inner,
              height: inner,
              borderRadius: radius - RIM,
              overflow: "hidden",
              alignItems: "center",
              justifyContent: "flex-end",
            }}
          >
            <LightPool size={inner * 0.7} top={-inner * 0.28} right={-inner * 0.2} opacity={0.22} />
            {/* the spotlight while this buddy dances */}
            <Animated.View
              pointerEvents="none"
              style={[
                {
                  position: "absolute",
                  top: -inner * 0.25,
                  width: inner * 1.2,
                  height: inner * 1.2,
                  borderRadius: inner,
                  backgroundColor: "rgba(255,255,255,0.5)",
                },
                glowStyle,
              ]}
            />
            <Animated.View style={[{ marginBottom: -inner * 0.05 }, buddyStyle]}>
              <Mascot
                variant={buddy}
                size={inner * 0.78}
                mood={lit ? "cheer" : "happy"}
                animated={false}
              />
            </Animated.View>
            <Animated.View
              pointerEvents="none"
              style={[
                {
                  position: "absolute",
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  backgroundColor: DANGER,
                },
                wrongStyle,
              ]}
            />
          </LinearGradient>
        </View>
      </Animated.View>
    </View>
  );
}

/** A small white pill: one step of the how-to. */
function StepChip({ icon, label }) {
  return (
    <View className="flex-row items-center rounded-full bg-white px-3 py-1.5">
      <Ionicons name={icon} size={14} color={GAME.accent} />
      <Text className="ml-1.5 font-body-bold text-xs text-ink">{label}</Text>
    </View>
  );
}

/** The start card: the game's gradient window in a white rim, dancers leaning out. */
function StartCard({ onPress, challenge }) {
  return (
    <Animated.View
      entering={FadeInDown.duration(DURATION.slow)}
      style={{ width: "100%", maxWidth: 520 }}
    >
      <View
        style={[
          cardShadow,
          { marginTop: 58, borderRadius: 38, padding: 6, backgroundColor: "#FFFFFF" },
        ]}
      >
        <LinearGradient
          colors={GAME.colors}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            borderRadius: 32,
            paddingHorizontal: 20,
            paddingBottom: 22,
            alignItems: "center",
          }}
        >
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              borderRadius: 32,
              overflow: "hidden",
            }}
          >
            <LightPool size={220} top={-90} right={-70} opacity={0.2} />
            <LightPool size={140} top={210} right={230} opacity={0.14} />
          </View>
          <View className="flex-row items-end" style={{ marginTop: -58 }}>
            <Mascot variant="kit" size={78} mood="happy" delay={200} />
            <Mascot variant="bun" size={112} mood="cheer" />
            <Mascot variant="hop" size={78} mood="happy" delay={500} />
          </View>
          <Text style={[display(36), { marginTop: 4, textAlign: "center" }]}>Pattern Parade</Text>
          <Text
            className="text-center font-body-semi text-base"
            style={{ color: INK, opacity: 0.78 }}
          >
            {GAME.tagline}
          </Text>
          {challenge.level ? (
            <ChallengeGoal level={challenge.level} n={challenge.n} />
          ) : (
            <View className="mt-3 flex-row flex-wrap justify-center gap-2">
              <StepChip icon="eye" label="Watch" />
              <StepChip icon="hand-left" label="Tap the same order" />
              <StepChip icon="add-circle" label="One more step" />
            </View>
          )}
          <PrimaryButton
            title="Start the parade"
            icon="musical-notes"
            onPress={onPress}
            style={{ marginTop: 18 }}
          />
        </LinearGradient>
      </View>
      {!challenge.level && (
        <Animated.View
          entering={FadeIn.delay(200).duration(DURATION.base)}
          style={{ alignItems: "center" }}
        >
          <LevelsButton
            gameId={GAME.id}
            count={challenge.count}
            onPress={challenge.openLevels}
            style={{ marginTop: 12 }}
          />
        </Animated.View>
      )}
    </Animated.View>
  );
}

/** What's happening now, the hearts left and the dance as a row of steps. */
function StatusCard({ status, hud, lives, showing }) {
  const s = STATUS[status] ?? STATUS.watch;
  return (
    <View style={cardShadow} className="rounded-[28px] bg-white px-4 py-3">
      <View className="flex-row items-center">
        <View
          className="h-11 w-11 items-center justify-center rounded-2xl"
          style={{ backgroundColor: `${GAME.accent}1F` }}
        >
          <Ionicons name={s.icon} size={22} color={GAME.accent} />
        </View>
        <View className="ml-3 flex-1">
          <Animated.Text
            key={status}
            entering={FadeIn.duration(DURATION.base)}
            style={{ fontFamily: FONTS.black, fontSize: 16, lineHeight: 22, color: INK }}
          >
            {s.title}
          </Animated.Text>
          <Text className="font-body text-xs text-ink-mute">
            Round {hud.round + 1} · {hud.length} steps
          </Text>
        </View>
        <View className="flex-row gap-0.5" accessibilityLabel={`${hud.lives} hearts left`}>
          {Array.from({ length: lives }, (_, i) => (
            <Ionicons
              key={i}
              name={i < hud.lives ? "heart" : "heart-outline"}
              size={20}
              color={i < hud.lives ? DANGER : "#C9C3D6"}
            />
          ))}
        </View>
      </View>
      <View className="mt-3 flex-row gap-1.5">
        {Array.from({ length: hud.length }, (_, i) => {
          const done = status === "play" || status === "cleared" ? i < hud.progress : i < showing;
          return (
            <View
              key={i}
              style={{
                flex: 1,
                height: 8,
                borderRadius: 99,
                backgroundColor: done
                  ? status === "play" || status === "cleared"
                    ? INK
                    : GAME.accent
                  : HAIRLINE,
              }}
            />
          );
        })}
      </View>
    </View>
  );
}

// Remount per level so every level starts from a clean slate.
export default function ParadeScreen() {
  const { level } = useLocalSearchParams();
  return <Parade key={level ?? "endless"} />;
}

function Parade() {
  const best = useGameStore((s) => s.best[GAME.id]);
  const recordGame = useGameStore((s) => s.recordGame);
  const challenge = useChallenge(GAME.id);
  const levelConfig = challenge.level?.config;
  const cfg = useMemo(() => ({ ...PARADE_DEFAULTS, ...(levelConfig ?? {}) }), [levelConfig]);

  const [phase, setPhase] = useState("ready"); // ready | watch | play | over
  const [status, setStatus] = useState("watch");
  const [showing, setShowing] = useState(0); // steps of the show played so far
  const [hud, setHud] = useState(null);
  const [lit, setLit] = useState(-1);
  const [miss, setMiss] = useState(null);
  const [result, setResult] = useState(null);
  const [area, setArea] = useState(null);
  const parade = useRef(null);
  const timers = useRef([]);

  const later = (fn, ms) => timers.current.push(setTimeout(fn, ms));
  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  useEffect(() => clearTimers, []);

  /** Plays the current dance, then hands over to the player. */
  const playShow = useCallback(() => {
    const p = parade.current;
    const step = p.stepMs;
    setPhase("watch");
    setStatus(cfg.reverse ? "reverse" : "watch");
    setShowing(0);
    p.show.forEach((pad, k) => {
      later(
        () => {
          setLit(pad);
          setShowing(k + 1);
          sfx(NOTES[pad]);
        },
        500 + k * step,
      );
      later(() => setLit(-1), 500 + k * step + step * 0.62);
    });
    later(
      () => {
        setPhase("play");
        setStatus("play");
      },
      500 + p.show.length * step,
    );
  }, [cfg.reverse]);

  const finish = useCallback(() => {
    const p = parade.current;
    setPhase("over");
    const stats = { rounds: p.round, longest: p.longest, score: p.score };
    later(() => {
      if (challenge.level) {
        const res = challenge.complete(stats, {});
        setResult({ ...res, challenge: true });
        return;
      }
      const outcome = recordGame(GAME.id, p.score, { xp: 10 + p.score });
      setResult({ ...outcome, ...stats });
    }, 700);
  }, [challenge, recordGame]);

  const start = () => {
    clearTimers();
    parade.current = createParade(cfg, (Date.now() % 100000) + 1);
    setHud(snap(parade.current));
    setResult(null);
    setMiss(null);
    setLit(-1);
    sfx("go");
    playShow();
  };

  const tap = (pad) => {
    const p = parade.current;
    if (phase !== "play" || !p) return;
    setLit(pad);
    later(() => setLit((l) => (l === pad ? -1 : l)), 180);
    const before = p.length;
    const res = p.tap(pad);
    const next = snap(p);
    if (res === "good") {
      sfx(NOTES[pad]);
      haptic.tap();
    } else if (res === "round") {
      sfx(NOTES[pad]);
      haptic.success();
      setPhase("watch");
      setStatus("cleared");
      // Hold the full track for a moment before the longer dance starts.
      next.progress = before;
      next.length = before;
      later(() => {
        setHud(snap(p));
        sfx("levelup");
      }, 500);
      later(playShow, 1100);
    } else if (res === "miss") {
      sfx("wrong");
      haptic.error();
      setMiss({ pad, n: Date.now() });
      setPhase("watch");
      setStatus("oops");
      later(playShow, 1100);
    } else if (res === "over") {
      sfx("wrong");
      haptic.error();
      setMiss({ pad, n: Date.now() });
      setStatus("over");
      finish();
    }
    setHud(next);
  };

  const pads = cfg.pads;
  const cols = pads === 4 ? 2 : 3;
  const rows = Math.ceil(pads / cols);
  const size = area
    ? Math.min(
        (area.w - 40 - GAP * (cols - 1)) / cols,
        (area.h - 40 - GAP * (rows - 1)) / rows,
        170,
      )
    : 0;
  const order = hud?.order ?? Array.from({ length: pads }, (_, i) => i);

  return (
    <GradientScreen theme={GAME.id} edges={["top", "bottom"]}>
      <GameHeader
        title={challenge.level ? `Level ${challenge.n}` : "Parade"}
        score={hud?.score ?? 0}
        best={challenge.level ? challenge.bestLabel : best}
      />

      {phase !== "ready" && hud && (
        <Animated.View
          entering={FadeInDown.duration(DURATION.base)}
          style={{ marginTop: 12, paddingHorizontal: 20 }}
        >
          <StatusCard status={status} hud={hud} lives={cfg.lives} showing={showing} />
        </Animated.View>
      )}

      <View
        style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
        onLayout={(e) => setArea({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      >
        {phase === "ready" ? (
          <View className="w-full items-center px-5">
            <StartCard onPress={start} challenge={challenge} />
          </View>
        ) : (
          area && (
            <View
              style={{
                width: cols * size + (cols - 1) * GAP,
                flexDirection: "row",
                flexWrap: "wrap",
                justifyContent: "center",
                gap: GAP,
              }}
            >
              {order.map((pad, slot) => (
                <Animated.View
                  key={pad}
                  entering={FadeInDown.delay(slot * 70).duration(DURATION.base)}
                >
                  <Pad
                    pad={pad}
                    size={size}
                    lit={lit === pad}
                    dim={phase === "watch"}
                    miss={miss?.pad === pad ? miss.n : null}
                    enabled={phase === "play"}
                    onTap={tap}
                  />
                </Animated.View>
              ))}
            </View>
          )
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
          title="The parade stopped!"
          game={GAME}
          score={hud?.score ?? 0}
          best={best}
          result={result}
          onPlayAgain={start}
          extra={
            <Text className="mt-2 font-body-semi text-sm text-ink-mute">
              {result.rounds} rounds · longest dance {result.longest} steps
            </Text>
          }
        />
      )}
    </GradientScreen>
  );
}
