import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Text, useWindowDimensions, View } from "react-native";
import Animated, {
  Easing,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from "react-native-reanimated";

import { ChallengeResult } from "../../components/Challenge";
import GameOverModal from "../../components/GameOverModal";
import GameStage from "../../components/stage/GameStage";
import { CardText, StartCard } from "../../components/stage/StageCard";
import { StageBar, StageHeader } from "../../components/stage/StageHud";
import Mascot from "../../components/Mascot";
import { getGame } from "../../games/registry";
import { SHADOW_DEFAULTS } from "../../games/shadow/levels";
import { makeRound, multiplierFor, tierFor, TIER_AT } from "../../games/shadow/logic";
import useChallenge from "../../games/useChallenge";
import { haptic } from "../../lib/haptics";
import { createRng } from "../../lib/random";
import { popFor, sfx } from "../../lib/sound";
import { useGameStore } from "../../store/useGameStore";
import { cardShadow, display } from "../../theme";

const GAME = getGame("shadow");
const METRIC_UNITS = { score: "pts", correct: "right", streak: "in a row" };
const GAP = 12;
const GOOD = "#1FB865";
const BAD = "#F03B3B";
const INK_SHADOW = "#2B2D4A";
const EASE = Easing.inOut(Easing.cubic);

const outfitOf = (o) => (o.hat ? { hat: o.hat } : null);
const moodOf = (o) => (o.pose === "up" ? "cheer" : "happy");

/** One choice: a dressed-up buddy. Reacts on touch-down for instant taps. */
function Choice({ option, size, onTap, reveal, index }) {
  const pop = useSharedValue(1);
  const shake = useSharedValue(0);
  useEffect(() => {
    if (reveal === "wrong") {
      const t = { duration: 45 };
      shake.set(
        withSequence(withTiming(-8, t), withTiming(8, t), withTiming(-5, t), withTiming(0, t)),
      );
    }
    if (reveal === "right") {
      pop.set(
        withSequence(
          withTiming(1.08, { duration: 110, easing: EASE }),
          withTiming(1, { duration: 200, easing: EASE }),
        ),
      );
    }
  }, [reveal, pop, shake]);
  const style = useAnimatedStyle(() => ({
    transform: [{ scale: pop.value }, { translateX: shake.value }],
  }));
  const ring = reveal === "right" ? GOOD : reveal === "wrong" ? BAD : "transparent";
  return (
    <View
      onStartShouldSetResponder={() => true}
      onResponderGrant={onTap}
      accessibilityRole="button"
      accessibilityLabel={`Choice ${index + 1}`}
    >
      <Animated.View style={style}>
        <View
          style={[
            {
              width: size,
              height: size,
              borderRadius: 24,
              borderWidth: reveal ? 4 : 1.5,
              borderColor: reveal ? ring : "rgba(255,211,138,0.18)",
              backgroundColor: "rgba(255,255,255,0.08)",
              alignItems: "center",
              justifyContent: "center",
            },
          ]}
        >
          <Mascot
            variant={option.variant}
            size={size * 0.74}
            mood={moodOf(option)}
            outfit={outfitOf(option)}
            animated={false}
          />
        </View>
      </Animated.View>
    </View>
  );
}

// Remount per level so every level starts from a clean slate.
export default function ShadowScreen() {
  const { level } = useLocalSearchParams();
  return <ShadowMatch key={level ?? "endless"} />;
}

function ShadowMatch() {
  const { width } = useWindowDimensions();
  const best = useGameStore((s) => s.best[GAME.id]);
  const recordGame = useGameStore((s) => s.recordGame);
  const challenge = useChallenge(GAME.id);
  const levelConfig = challenge.level?.config;
  const cfg = useMemo(() => ({ ...SHADOW_DEFAULTS, ...(levelConfig ?? {}) }), [levelConfig]);

  const [phase, setPhase] = useState("ready"); // ready | playing | over
  const [round, setRound] = useState(null);
  const [reveal, setReveal] = useState(null); // { picked, right }
  const [hud, setHud] = useState({ score: 0, streak: 0, correct: 0 });
  const [timeLeft, setTimeLeft] = useState(cfg.duration);
  const [result, setResult] = useState(null);
  const [area, setArea] = useState(null);

  const rand = useRef(null);
  const stats = useRef({ score: 0, correct: 0, streak: 0, bestStreak: 0, misses: 0 });
  const endAt = useRef(0);
  const busy = useRef(false);
  const roundNo = useRef(0);
  const pausedAt = useRef(0); // "Leave the game?" is open
  const [paused, setPaused] = useState(false);
  const clock = useSharedValue(1);

  const deal = useCallback(() => {
    const s = stats.current;
    const tier = Math.max(cfg.startTier, tierFor(s.correct));
    roundNo.current++;
    setRound({ ...makeRound(tier, rand.current, { options: cfg.options }), id: roundNo.current });
    setReveal(null);
    busy.current = false;
  }, [cfg]);

  const finish = useCallback(() => {
    setPhase("over");
    haptic.heavy();
    const s = stats.current;
    if (challenge.level) {
      const res = challenge.complete({ score: s.score, correct: s.correct, streak: s.bestStreak });
      setResult({ ...res, challenge: true });
      return;
    }
    const outcome = recordGame(GAME.id, s.score, { xp: 10 + Math.floor(s.score / 2) });
    setResult({ ...outcome, correct: s.correct, bestStreak: s.bestStreak, misses: s.misses });
  }, [challenge, recordGame]);

  // Clock: misses take time off by moving the end.
  useEffect(() => {
    if (phase !== "playing" || paused) return undefined;
    const id = setInterval(() => {
      const left = Math.max(0, (endAt.current - Date.now()) / 1000);
      setTimeLeft(left);
      clock.set(Math.min(1, left / cfg.duration));
      if (left <= 0) {
        clearInterval(id);
        finish();
      }
    }, 100);
    return () => clearInterval(id);
  }, [phase, paused, finish, clock, cfg.duration]);

  // "Leave the game?" stops the clock until you stay.
  const onExitAsk = useCallback(
    (asking) => {
      if (asking) {
        if (phase !== "playing" || pausedAt.current) return;
        pausedAt.current = Date.now();
        setPaused(true);
        return;
      }
      if (!pausedAt.current) return;
      endAt.current += Date.now() - pausedAt.current;
      pausedAt.current = 0;
      setPaused(false);
    },
    [phase],
  );

  const start = () => {
    rand.current = createRng(Date.now() % 1000003);
    stats.current = { score: 0, correct: 0, streak: 0, bestStreak: 0, misses: 0 };
    setHud({ score: 0, streak: 0, correct: 0 });
    endAt.current = Date.now() + cfg.duration * 1000;
    setTimeLeft(cfg.duration);
    clock.set(1);
    setResult(null);
    setPhase("playing");
    sfx("go");
    deal();
  };

  const tap = (i) => {
    if (phase !== "playing" || busy.current || !round) return;
    busy.current = true;
    const s = stats.current;
    if (i === round.answer) {
      s.correct++;
      s.streak++;
      s.bestStreak = Math.max(s.bestStreak, s.streak);
      s.score += multiplierFor(s.streak - 1);
      haptic.tap();
      sfx(popFor(multiplierFor(s.streak - 1)));
      if (TIER_AT.includes(s.correct)) sfx("levelup");
      setReveal({ picked: i, right: true });
      setHud({ score: s.score, streak: s.streak, correct: s.correct });
      setTimeout(deal, 450);
      return;
    }
    s.misses++;
    s.streak = 0;
    haptic.error();
    sfx("wrong");
    setReveal({ picked: i, right: false });
    setHud({ score: s.score, streak: 0, correct: s.correct });
    if (cfg.suddenDeath) {
      setTimeout(finish, 900);
      return;
    }
    endAt.current -= cfg.penalty * 1000;
    setTimeout(deal, 950);
  };

  // Everything is sized from the space left under the timer, so it fits short phones too.
  const cols = cfg.options === 4 ? 2 : 3;
  const rows = Math.ceil(cfg.options / cols);
  const availH = area?.h ?? 520;
  const shadowSize = Math.max(86, Math.min(150, availH * 0.27, width * 0.36));
  const cardH = shadowSize * 1.1 + 20;
  const size = Math.max(
    64,
    Math.min(
      (width - 40 - GAP * (cols - 1)) / cols,
      (availH - cardH - 36 - GAP * (rows - 1)) / rows,
      cols === 2 ? 150 : 112,
    ),
  );
  const mult = multiplierFor(hud.streak);
  const ratio = Math.max(0, Math.min(1, timeLeft / cfg.duration));

  return (
    <GameStage theme={GAME.id} confirmExit={phase !== "ready"} onExitAsk={onExitAsk}>
      <StageHeader
        title={challenge.level ? `Level ${challenge.n}` : GAME.title}
        value={hud.score}
        best={challenge.level ? challenge.bestLabel : best}
      />
      <StageBar
        icon="time"
        text={`${Math.ceil(timeLeft)}s`}
        warn={phase === "playing" && ratio < 0.25}
        progress={clock}
        colors={["#FFE9B8", "#FFC266"]}
        right={
          <View className="flex-row items-center">
            {hud.streak > 0 && (
              <View className="mr-1 flex-row items-center">
                <Ionicons name="flame" size={13} color="#FFD38A" />
                <Text className="ml-0.5 font-body-black text-xs text-white">{hud.streak}</Text>
              </View>
            )}
            <View className="px-1.5" style={{ backgroundColor: "#FFD38A", borderRadius: 999 }}>
              <Text className="font-body-black text-xs text-ink">×{mult}</Text>
            </View>
          </View>
        }
      />

      <View
        style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
        onLayout={(e) => setArea({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      >
        {phase !== "ready" && round && (
          <>
            <Animated.View key={`s${round.id}`} entering={FadeInDown.duration(220)}>
              <View
                style={[
                  cardShadow,
                  {
                    width: width - 40,
                    height: cardH,
                    marginBottom: 16,
                    borderRadius: 24,
                    overflow: "hidden",
                  },
                ]}
                className="flex-row items-center px-3"
              >
                <LinearGradient
                  colors={["#FFF3D6", "#F7CE85"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
                />
                <View
                  style={{
                    width: shadowSize,
                    height: shadowSize * 1.1,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <View
                    style={{
                      position: "absolute",
                      width: shadowSize * 0.88,
                      height: shadowSize * 0.88,
                      borderRadius: shadowSize,
                      backgroundColor: "rgba(255,255,255,0.55)",
                    }}
                  />
                  <Mascot
                    variant={round.target.variant}
                    size={shadowSize}
                    mood={moodOf(round.target)}
                    outfit={outfitOf(round.target)}
                    silhouette={INK_SHADOW}
                    animated={false}
                  />
                </View>
                <View className="ml-2 flex-1">
                  <Text style={display(26)}>Who cast this shadow?</Text>
                  <Text className="mt-1 font-body-semi text-xs text-ink-soft">
                    Look at ears, tails, hats and arms
                  </Text>
                </View>
              </View>
            </Animated.View>
            <View
              style={{
                width: size * cols + GAP * (cols - 1),
                flexDirection: "row",
                flexWrap: "wrap",
                justifyContent: "center",
                gap: GAP,
              }}
            >
              {round.options.map((o, i) => (
                <Choice
                  key={`${round.id}-${i}`}
                  index={i}
                  option={o}
                  size={size}
                  onTap={() => tap(i)}
                  reveal={
                    !reveal
                      ? null
                      : i === round.answer
                        ? "right"
                        : i === reveal.picked
                          ? "wrong"
                          : null
                  }
                />
              ))}
            </View>
          </>
        )}
      </View>

      {phase === "ready" && (
        <StartCard
          theme={GAME.id}
          gameId={GAME.id}
          mascot={GAME.mascot}
          title="Who's that?"
          challenge={challenge}
          onStart={start}
          startIcon="eye"
        >
          <CardText>
            A buddy is hiding in the shadows. Look at the outline (ears, tails, hats and arms) and
            tap the buddy who cast it!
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
          title={cfg.suddenDeath ? "Gotcha!" : "Time's up!"}
          mood={cfg.suddenDeath ? "fail" : "success"}
          game={GAME}
          score={hud.score}
          best={best}
          result={result}
          onPlayAgain={start}
          extra={
            <Text className="mt-2 font-body-semi text-sm text-ink-mute">
              {result.correct} right · best streak {result.bestStreak} · {result.misses} missed
            </Text>
          }
        />
      )}
    </GameStage>
  );
}
