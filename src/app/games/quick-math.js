import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Platform, Text, View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, {
  cancelAnimation,
  Easing,
  FadeIn,
  FadeInUp,
  FadeOut,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
  ZoomIn,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { ChallengeResult } from "../../components/Challenge";
import GameOverModal from "../../components/GameOverModal";
import PressableScale from "../../components/PressableScale";
import GameStage from "../../components/stage/GameStage";
import { CardText, StartCard } from "../../components/stage/StageCard";
import { StageBar, StageHeader } from "../../components/stage/StageHud";
import { MATH_DEFAULTS } from "../../games/math/levels";
import { cardTime, makeQuestion, multiplierFor, tierFor, TIERS } from "../../games/math/logic";
import { getGame } from "../../games/registry";
import useChallenge from "../../games/useChallenge";
import { haptic } from "../../lib/haptics";
import { popFor, sfx } from "../../lib/sound";
import { useGameStore } from "../../store/useGameStore";
import { cardShadow, display, INK } from "../../theme";
import { settle } from "../../lib/motion";

const GAME = getGame("quick-math");
const METRIC_UNITS = { score: "pts", correct: "correct", streak: "in a row" };
const THROW = 520;
const GREEN = "#1FBF7A";
const RED = "#E5484D";

let questionId = 0;
// Font size from length: auto-shrinking text isn't available on web, and
// "144 ÷ 12 = 12" at full size would overflow the card.
const equationSize = (text) => Math.min(64, Math.floor(560 / text.length));

// Remount per level so every level starts from a clean slate.
export default function QuickMathScreen() {
  const { level } = useLocalSearchParams();
  return <QuickMath key={level ?? "endless"} />;
}

function QuickMath() {
  const best = useGameStore((s) => s.best[GAME.id]);
  const recordGame = useGameStore((s) => s.recordGame);
  const challenge = useChallenge(GAME.id);
  const cfg = useMemo(
    () => ({ ...MATH_DEFAULTS, ...(challenge.level?.config ?? {}) }),
    [challenge.level],
  );
  const ROUND_MS = cfg.duration * 1000;
  const custom = useMemo(() => (cfg.ops ? { ops: cfg.ops, max: cfg.max } : null), [cfg]);

  const [phase, setPhase] = useState("ready"); // ready | playing | over
  const [question, setQuestion] = useState(null);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [timeLeft, setTimeLeft] = useState(ROUND_MS);
  const [hint, setHint] = useState(null); // the correct equation after a miss
  const [toast, setToast] = useState(null);
  const [tier, setTier] = useState(0);
  const [result, setResult] = useState(null);

  const run = useRef({
    score: 0,
    correct: 0,
    streak: 0,
    bestStreak: 0,
    tier: 0,
    endAt: 0,
    busy: false,
  });
  const cardTimer = useRef(null);
  const currentId = useRef(0); // answers for any other card are stale and ignored
  const answerRef = useRef(null); // latest `answer`, for timers and UI-thread callbacks
  const x = useSharedValue(0); // card drag offset
  const timer = useSharedValue(1); // per-card time left (1 → 0)
  const glow = useSharedValue(0); // +1 green flash, -1 red flash
  const shake = useSharedValue(0);
  const cardMs = useRef(0); // current card's full time
  const pausedAt = useRef(0);
  const [paused, setPaused] = useState(false); // "Leave the game?" is open
  const roundBar = useSharedValue(1);

  const nextCard = useCallback(() => {
    const r = run.current;
    const q = { ...makeQuestion(r.tier, Math.random, custom), id: ++questionId };
    currentId.current = q.id;
    setQuestion(q);
    x.set(0);
    r.busy = false;
    const secs = cardTime(r.correct) * cfg.cardScale;
    cardMs.current = secs * 1000;
    timer.set(1);
    timer.set(withTiming(0, { duration: secs * 1000, easing: Easing.linear }));
    clearTimeout(cardTimer.current);
    cardTimer.current = setTimeout(() => answerRef.current?.(null, q), secs * 1000);
  }, [cfg.cardScale, custom, timer, x]);

  const finish = useCallback(() => {
    clearTimeout(cardTimer.current);
    setPhase("over");
    haptic.heavy();
    const r = run.current;
    const records = { qmBestStreak: r.bestStreak, qmTier: r.tier };
    if (challenge.level) {
      const res = challenge.complete(
        { score: r.score, correct: r.correct, streak: r.bestStreak },
        records,
      );
      setResult({ ...res, challenge: true });
      return;
    }
    const outcome = recordGame(GAME.id, r.score, {
      xp: 10 + Math.floor(r.score / 2),
      records,
    });
    setResult({ ...outcome, correct: r.correct, bestStreak: r.bestStreak });
  }, [challenge, recordGame]);

  /** side: "right" (true), "left" (false) or null (ran out of time). */
  const answer = useCallback(
    (side, q) => {
      const r = run.current;
      if (q.id !== currentId.current) return; // already answered (e.g. timed out mid-fling)
      currentId.current = -1;
      r.busy = true;
      clearTimeout(cardTimer.current);
      const right = side != null && (side === "right") === q.isTrue;
      if (right) {
        r.correct += 1;
        r.streak += 1;
        r.bestStreak = Math.max(r.bestStreak, r.streak);
        const mult = multiplierFor(r.streak);
        r.score += mult;
        setScore(r.score);
        setHint(null);
        glow.set(withSequence(withTiming(1, { duration: 60 }), withTiming(0, { duration: 300 })));
        haptic.tap();
        sfx(popFor(mult));
        // Practice levels (custom ops) stay on their chosen skill.
        const tier = custom ? r.tier : Math.max(cfg.startTier, tierFor(r.correct));
        if (tier > r.tier) {
          r.tier = tier;
          setTier(tier);
          setToast(TIERS[tier].name + "!");
          setTimeout(() => setToast(null), 1600);
          sfx("levelup");
        }
      } else {
        r.streak = 0;
        r.endAt -= cfg.penalty * 1000;
        if (cfg.suddenDeath) r.endAt = 0; // one miss ends the round
        setHint(`${q.a} ${q.op} ${q.b} = ${q.truth}`);
        glow.set(withSequence(withTiming(-1, { duration: 60 }), withTiming(0, { duration: 380 })));
        shake.set(
          withSequence(
            withTiming(-10, { duration: 45 }),
            withTiming(10, { duration: 45 }),
            withTiming(0, { duration: 45 }),
          ),
        );
        haptic.error();
        sfx("wrong");
      }
      setStreak(r.streak);
      if (Date.now() >= r.endAt) finish();
      else nextCard();
    },
    [cfg.penalty, cfg.startTier, cfg.suddenDeath, custom, finish, glow, nextCard, shake],
  );
  useEffect(() => {
    answerRef.current = answer;
  }, [answer]);

  // Called back from the UI thread once the fling animation ends.
  const answerFromFling = useCallback((side, q) => answerRef.current?.(side, q), []);

  /** Flings the card off to one side, then scores it. */
  const commit = useCallback(
    (side) => {
      if (!question || run.current.busy) return;
      run.current.busy = true;
      const q = question;
      sfx("whoosh");
      x.set(
        withTiming(side === "right" ? THROW : -THROW, { duration: 160 }, (done) => {
          if (done) scheduleOnRN(answerFromFling, side, q);
        }),
      );
    },
    [answerFromFling, question, x],
  );

  const start = () => {
    run.current = {
      score: 0,
      correct: 0,
      streak: 0,
      bestStreak: 0,
      tier: cfg.startTier,
      endAt: Date.now() + ROUND_MS,
      busy: false,
    };
    setScore(0);
    setStreak(0);
    setHint(null);
    setResult(null);
    setTier(cfg.startTier);
    setTimeLeft(ROUND_MS);
    roundBar.set(1);
    setPhase("playing");
    sfx("go");
    nextCard();
  };

  // Round clock.
  useEffect(() => {
    if (phase !== "playing" || paused) return undefined;
    const id = setInterval(() => {
      const left = Math.max(0, run.current.endAt - Date.now());
      setTimeLeft(left);
      roundBar.set(left / ROUND_MS);
      if (left <= 0) {
        clearInterval(id);
        finish();
      }
    }, 100);
    return () => clearInterval(id);
  }, [phase, paused, finish, roundBar, ROUND_MS]);

  // "Leave the game?" freezes the round clock and the card's timer until you stay.
  const onExitAsk = useCallback(
    (asking) => {
      if (asking) {
        if (phase !== "playing" || pausedAt.current) return;
        pausedAt.current = Date.now();
        clearTimeout(cardTimer.current);
        cancelAnimation(timer);
        setPaused(true);
        return;
      }
      if (!pausedAt.current) return;
      run.current.endAt += Date.now() - pausedAt.current;
      pausedAt.current = 0;
      setPaused(false);
      const q = question;
      const left = timer.get() * cardMs.current;
      timer.set(withTiming(0, { duration: left, easing: Easing.linear }));
      cardTimer.current = setTimeout(() => answerRef.current?.(null, q), left);
    },
    [phase, question, timer],
  );

  useEffect(() => () => clearTimeout(cardTimer.current), []);

  // Arrow keys on web.
  useEffect(() => {
    if (Platform.OS !== "web" || phase !== "playing") return undefined;
    const onKey = (e) => {
      if (e.key === "ArrowRight") commit("right");
      if (e.key === "ArrowLeft") commit("left");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, commit]);

  const drag = usePanGesture({
    onUpdate: (e) => {
      "worklet";
      x.set(e.translationX);
    },
    onDeactivate: (e) => {
      "worklet";
      if (Math.abs(e.translationX) > 90 || Math.abs(e.velocityX) > 800) {
        scheduleOnRN(commit, e.translationX > 0 ? "right" : "left");
      } else {
        x.set(settle(0));
      }
    },
  });

  const cardStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { rotate: `${x.value / 18}deg` }],
  }));
  const trueStamp = useAnimatedStyle(() => ({
    opacity: interpolate(x.value, [20, 110], [0, 1], "clamp"),
  }));
  const falseStamp = useAnimatedStyle(() => ({
    opacity: interpolate(x.value, [-110, -20], [1, 0], "clamp"),
  }));
  const timerStyle = useAnimatedStyle(() => ({
    width: `${timer.value * 100}%`,
    backgroundColor: timer.value < 0.3 ? RED : "#FF9A3D",
  }));
  const glowStyle = useAnimatedStyle(() => ({
    opacity: Math.abs(glow.value) * 0.35,
    backgroundColor: glow.value >= 0 ? GREEN : RED,
  }));
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));
  const secs = Math.ceil(timeLeft / 1000);
  const mult = multiplierFor(streak);
  const fill = { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 };

  return (
    <GameStage theme={GAME.id} confirmExit={phase !== "ready"} onExitAsk={onExitAsk}>
      <StageHeader
        title={challenge.level ? `Level ${challenge.n}` : GAME.title}
        value={score}
        best={challenge.level ? challenge.bestLabel : best}
      />
      <StageBar
        icon="time"
        text={`${secs}s`}
        warn={phase === "playing" && secs <= 10}
        progress={roundBar}
        colors={["#FFE08A", "#FF9A3D"]}
        right={
          streak >= 3 ? (
            <Animated.View key={mult} entering={FadeIn.duration(220)}>
              <View className="flex-row items-center rounded-full bg-[#FFC266] px-2 py-0.5">
                <Ionicons name="flame" size={12} color={INK} />
                <Text className="ml-0.5 font-body-black text-xs text-ink">
                  {streak}
                  {mult > 1 ? ` ×${mult}` : ""}
                </Text>
              </View>
            </Animated.View>
          ) : null
        }
      />

      <Animated.View
        style={[
          { flex: 1, margin: 20, alignItems: "center", justifyContent: "center" },
          shakeStyle,
        ]}
      >
        <Animated.View pointerEvents="none" style={[fill, { borderRadius: 32 }, glowStyle]} />

        {phase === "playing" && question && (
          <GestureDetector gesture={drag}>
            <Animated.View style={[{ width: "100%", maxWidth: 340 }, cardStyle]}>
              <Animated.View key={question.id} entering={ZoomIn}>
                <View style={cardShadow} className="overflow-hidden rounded-[32px] bg-white">
                  <View className="h-2 bg-[#EEE]">
                    <Animated.View style={[{ height: "100%" }, timerStyle]} />
                  </View>
                  <View className="items-center px-6 py-12">
                    <Text className="mb-2 font-body-bold text-xs uppercase tracking-[2px] text-ink-mute">
                      {TIERS[tier].name}
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={[display(equationSize(question.text)), { textAlign: "center" }]}
                    >
                      {question.text}
                    </Text>
                    <Text className="mt-3 font-body-semi text-sm text-ink-mute">
                      True or false?
                    </Text>
                  </View>
                  <Animated.View
                    pointerEvents="none"
                    style={[
                      {
                        position: "absolute",
                        top: 24,
                        left: 22,
                        transform: [{ rotate: "-14deg" }],
                      },
                      trueStamp,
                    ]}
                  >
                    <View
                      style={{
                        borderWidth: 4,
                        borderColor: GREEN,
                        borderRadius: 12,
                        paddingHorizontal: 10,
                      }}
                    >
                      <Text style={[display(30), { color: GREEN }]}>True</Text>
                    </View>
                  </Animated.View>
                  <Animated.View
                    pointerEvents="none"
                    style={[
                      {
                        position: "absolute",
                        top: 24,
                        right: 22,
                        transform: [{ rotate: "14deg" }],
                      },
                      falseStamp,
                    ]}
                  >
                    <View
                      style={{
                        borderWidth: 4,
                        borderColor: RED,
                        borderRadius: 12,
                        paddingHorizontal: 10,
                      }}
                    >
                      <Text style={[display(30), { color: RED }]}>False</Text>
                    </View>
                  </Animated.View>
                </View>
              </Animated.View>
            </Animated.View>
          </GestureDetector>
        )}

        {hint && phase === "playing" && (
          <Animated.View
            key={hint}
            entering={FadeInUp}
            exiting={FadeOut}
            style={{ position: "absolute", bottom: 4 }}
          >
            <View className="rounded-full bg-white px-4 py-2">
              <Text className="font-body-bold text-sm text-ink">Oops — {hint}</Text>
            </View>
          </Animated.View>
        )}
        {toast && (
          <Animated.View
            entering={ZoomIn}
            exiting={FadeOut}
            style={{ position: "absolute", top: 4 }}
          >
            <View className="flex-row items-center rounded-full bg-[#FFC266] px-5 py-2">
              <Ionicons name="arrow-up-circle" size={16} color={INK} />
              <Text className="ml-1.5 font-body-black text-ink">{toast}</Text>
            </View>
          </Animated.View>
        )}
      </Animated.View>

      {phase === "playing" && (
        <View className="flex-row justify-center gap-10 pb-6">
          <PressableScale
            onPress={() => commit("left")}
            hapticFeedback={false}
            accessibilityLabel="False"
          >
            <LinearGradient
              colors={["#FF8A8F", RED]}
              style={{
                width: 76,
                height: 76,
                borderRadius: 38,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons name="close" size={38} color="#fff" />
            </LinearGradient>
          </PressableScale>
          <PressableScale
            onPress={() => commit("right")}
            hapticFeedback={false}
            accessibilityLabel="True"
          >
            <LinearGradient
              colors={["#6DE3A8", GREEN]}
              style={{
                width: 76,
                height: 76,
                borderRadius: 38,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons name="checkmark" size={38} color="#fff" />
            </LinearGradient>
          </PressableScale>
        </View>
      )}

      {phase === "ready" && (
        <StartCard
          theme={GAME.id}
          gameId={GAME.id}
          mascot={GAME.mascot}
          title="Quick Math"
          challenge={challenge}
          onStart={start}
          startIcon="calculator"
        >
          <CardText>
            Swipe right if the sum is true, left if it&apos;s false.{"\n"}Streaks multiply your
            points, and a mistake costs 3 seconds.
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
          title="Time's up!"
          mood="success"
          game={GAME}
          score={score}
          best={best}
          result={result}
          onPlayAgain={start}
          extra={
            <Text className="mt-2 font-body-semi text-sm text-ink-mute">
              {result.correct} correct · best streak {result.bestStreak}
            </Text>
          }
        />
      )}
    </GameStage>
  );
}
