import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
  ZoomIn,
} from "react-native-reanimated";

import { ChallengeResult } from "../../components/Challenge";
import GameOverModal from "../../components/GameOverModal";
import GameStage from "../../components/stage/GameStage";
import { CardText, StartCard } from "../../components/stage/StageCard";
import { StageHeader } from "../../components/stage/StageHud";
import Mascot from "../../components/Mascot";
import { PARADE_DEFAULTS } from "../../games/parade/levels";
import { createParade, DANCERS, PAD_COLOURS } from "../../games/parade/logic";
import { getGame } from "../../games/registry";
import useChallenge from "../../games/useChallenge";
import { haptic } from "../../lib/haptics";
import { sfx } from "../../lib/sound";
import { useGameStore } from "../../store/useGameStore";
import { cardShadow } from "../../theme";

const GAME = getGame("parade");
const METRIC_UNITS = { rounds: "rounds", longest: "steps", score: "pts" };
const GAP = 14;
/** Each pad's note. */
const NOTES = ["pop1", "pop2", "pop3", "pop4", "tick", "star"];
const EASE = Easing.inOut(Easing.cubic);

const snap = (p) => ({
  round: p.round,
  longest: p.longest,
  score: p.score,
  lives: p.lives,
  progress: p.progress,
  length: p.length,
  order: p.order,
});

/** One buddy on its coloured pad: it jumps and glows when it dances. */
function Pad({ pad, size, lit, dim, shake, onTap, enabled }) {
  const jump = useSharedValue(0);
  const shakeX = useSharedValue(0);
  useEffect(() => {
    jump.set(withTiming(lit ? 1 : 0, { duration: lit ? 140 : 220, easing: EASE }));
  }, [lit, jump]);
  useEffect(() => {
    if (!shake) return;
    const t = { duration: 50 };
    shakeX.set(
      withSequence(withTiming(-8, t), withTiming(8, t), withTiming(-5, t), withTiming(0, t)),
    );
  }, [shake, shakeX]);
  const padStyle = useAnimatedStyle(() => ({
    opacity: dim ? 0.55 + 0.45 * jump.value : 1,
    transform: [{ translateX: shakeX.value }, { scale: 1 + 0.07 * jump.value }],
  }));
  const buddyStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -size * 0.12 * jump.value }, { rotate: `${jump.value * 8}deg` }],
  }));
  const glowStyle = useAnimatedStyle(() => ({ opacity: jump.value }));
  const colour = PAD_COLOURS[pad];
  return (
    <View
      onStartShouldSetResponder={() => enabled}
      onResponderGrant={() => onTap(pad)}
      accessibilityRole="button"
      accessibilityLabel={`Pad ${pad + 1}`}
    >
      <Animated.View style={padStyle}>
        <View
          style={[
            cardShadow,
            {
              width: size,
              height: size,
              borderRadius: size * 0.26,
              backgroundColor: colour,
              borderWidth: 3,
              borderColor: "rgba(255,255,255,0.55)",
              alignItems: "center",
              justifyContent: "flex-end",
              overflow: "hidden",
            },
          ]}
        >
          <Animated.View
            pointerEvents="none"
            style={[
              {
                position: "absolute",
                top: -size * 0.2,
                width: size * 1.1,
                height: size * 1.1,
                borderRadius: size,
                backgroundColor: "rgba(255,255,255,0.45)",
              },
              glowStyle,
            ]}
          />
          <Animated.View style={[{ marginBottom: -size * 0.04 }, buddyStyle]}>
            <Mascot
              variant={DANCERS[pad]}
              size={size * 0.72}
              mood={lit ? "cheer" : "happy"}
              animated={false}
            />
          </Animated.View>
        </View>
      </Animated.View>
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
  const [hud, setHud] = useState(null);
  const [lit, setLit] = useState(-1);
  const [shake, setShake] = useState(null);
  const [message, setMessage] = useState("");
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

  const pausedFrom = useRef(null); // the phase "Leave the game?" interrupted

  /** Plays the current dance, then hands over to the player. */
  const playShow = useCallback(() => {
    const p = parade.current;
    const step = p.stepMs;
    setPhase("watch");
    setMessage(cfg.reverse ? "Watch… then tap it backwards!" : "Watch the dance…");
    p.show.forEach((pad, k) => {
      later(
        () => {
          setLit(pad);
          sfx(NOTES[pad]);
        },
        500 + k * step,
      );
      later(() => setLit(-1), 500 + k * step + step * 0.62);
    });
    later(
      () => {
        setPhase("play");
        setMessage("Your turn!");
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
    setLit(-1);
    sfx("go");
    playShow();
  };

  // "Leave the game?" stops a dance mid-show; staying plays it again from the top.
  const onExitAsk = (asking) => {
    if (asking) {
      if (phase !== "watch" && phase !== "play") return;
      pausedFrom.current = phase;
      clearTimers();
      setLit(-1);
      return;
    }
    const from = pausedFrom.current;
    pausedFrom.current = null;
    if (from === "watch") playShow();
  };

  const tap = (pad) => {
    const p = parade.current;
    if (phase !== "play" || !p || pausedFrom.current) return;
    setLit(pad);
    later(() => setLit((l) => (l === pad ? -1 : l)), 180);
    const res = p.tap(pad);
    setHud(snap(p));
    if (res === "good") {
      sfx(NOTES[pad]);
      haptic.tap();
    } else if (res === "round") {
      sfx(NOTES[pad]);
      haptic.success();
      setPhase("watch");
      setMessage(`Round ${p.round} cleared!`);
      later(() => sfx("levelup"), 200);
      later(playShow, 1100);
    } else if (res === "miss") {
      sfx("wrong");
      haptic.error();
      setShake({ pad, n: Date.now() });
      setPhase("watch");
      setMessage("Oops! Watch again…");
      later(playShow, 1100);
    } else if (res === "over") {
      sfx("wrong");
      haptic.error();
      setShake({ pad, n: Date.now() });
      setMessage("The parade stopped!");
      finish();
    }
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
    <GameStage theme={GAME.id} confirmExit={phase !== "ready"} onExitAsk={onExitAsk}>
      <StageHeader
        title={challenge.level ? `Level ${challenge.n}` : GAME.title}
        value={hud?.score ?? 0}
        best={challenge.level ? challenge.bestLabel : best}
      />

      {phase !== "ready" && hud && (
        <View className="mt-2 px-4">
          <View className="rounded-3xl bg-white/10 px-4 py-3">
            <View className="flex-row items-center justify-between">
              <Text className="font-body-black text-base text-white">{message}</Text>
              <View className="flex-row">
                {Array.from({ length: Math.max(0, hud.lives) }, (_, i) => (
                  <Ionicons
                    key={i}
                    name="heart"
                    size={16}
                    color="#FF4D6D"
                    style={{ marginLeft: 2 }}
                  />
                ))}
              </View>
            </View>
            <View className="mt-2 flex-row items-center justify-between">
              <View className="flex-row flex-wrap gap-1.5">
                {Array.from({ length: hud.length }, (_, i) => (
                  <View
                    key={i}
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: 5,
                      backgroundColor: i < hud.progress ? "#FFC266" : "rgba(255,255,255,0.15)",
                    }}
                  />
                ))}
              </View>
              <Text className="font-body-bold text-xs text-white/60">
                Round {hud.round + 1} · {hud.length} steps
              </Text>
            </View>
          </View>
        </View>
      )}

      <View
        style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
        onLayout={(e) => setArea({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      >
        {phase !== "ready" && area && (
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
              <Animated.View key={pad} entering={ZoomIn.delay(slot * 60).duration(280)}>
                <Pad
                  pad={pad}
                  size={size}
                  lit={lit === pad}
                  dim={phase === "watch"}
                  shake={shake?.pad === pad ? shake.n : null}
                  enabled={phase === "play"}
                  onTap={tap}
                />
              </Animated.View>
            ))}
          </View>
        )}
      </View>

      {phase === "ready" && (
        <StartCard
          theme={GAME.id}
          gameId={GAME.id}
          mascot={GAME.mascot}
          title="Let's dance!"
          challenge={challenge}
          onStart={start}
          startLabel="Start the parade"
          startIcon="musical-notes"
        >
          <CardText>
            Watch the buddies dance one after another, then tap them in the same order. Every round
            the dance gets one step longer!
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
    </GameStage>
  );
}
