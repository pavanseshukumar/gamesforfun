import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Text, useWindowDimensions, View } from "react-native";
import Animated, {
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from "react-native-reanimated";

import { ChallengeResult } from "../../components/Challenge";
import GameOverModal from "../../components/GameOverModal";
import Mascot from "../../components/Mascot";
import GameStage from "../../components/stage/GameStage";
import { CardText, StartCard } from "../../components/stage/StageCard";
import { StageBar, StageHeader } from "../../components/stage/StageHud";
import { ODD_DEFAULTS } from "../../games/odd/levels";
import { makeRound, multiplierFor, tierFor, TIER_AT } from "../../games/odd/logic";
import { getGame } from "../../games/registry";
import useChallenge from "../../games/useChallenge";
import { haptic } from "../../lib/haptics";
import { createRng } from "../../lib/random";
import { popFor, sfx } from "../../lib/sound";
import { useGameStore } from "../../store/useGameStore";
import { cardShadow, display } from "../../theme";
import { settle } from "../../lib/motion";

const GAME = getGame("odd");
const METRIC_UNITS = { score: "pts", correct: "right", streak: "in a row" };
const GAP = 14;
const GOOD = "#1FB865";
const BAD = "#F03B3B";

/** One of the four cards. Reacts on touch-down for instant taps. */
function Card({ card, size, onTap, reveal, index }) {
  const pop = useSharedValue(1);
  const shake = useSharedValue(0);
  useEffect(() => {
    if (reveal === "wrong") {
      shake.set(
        withSequence(
          withTiming(-8, { duration: 45 }),
          withTiming(8, { duration: 45 }),
          withTiming(-5, { duration: 45 }),
          withTiming(0, { duration: 45 }),
        ),
      );
    }
    if (reveal === "right") {
      pop.set(withSequence(withTiming(1.08, { duration: 90 }), settle(1)));
    }
  }, [reveal, pop, shake]);
  const style = useAnimatedStyle(() => ({
    transform: [{ scale: pop.value }, { translateX: shake.value }],
  }));

  // Buddy and word cards wear the game's colours in a light form (lime cream with an
  // olive rim) so every ink and buddy stays easy to read; swatches are their colour.
  const swatch = card.kind === "swatch";
  const ring =
    reveal === "right" ? GOOD : reveal === "wrong" ? BAD : swatch ? "transparent" : "#B8B23A";
  return (
    <View
      onStartShouldSetResponder={() => true}
      onResponderGrant={onTap}
      accessibilityRole="button"
      accessibilityLabel={`Card ${index + 1}`}
    >
      <Animated.View style={style}>
        <View
          style={[
            {
              width: size,
              height: size,
              borderRadius: 26,
              borderWidth: reveal ? 5 : swatch ? 0 : 2,
              borderColor: ring,
              backgroundColor: swatch ? card.colour : "#F2EFC4",
              alignItems: "center",
              justifyContent: "center",
              overflow: "hidden",
            },
            cardShadow,
          ]}
        >
          {!swatch && (
            <LinearGradient
              colors={["#FBFAE8", "#E4E0A2"]}
              start={{ x: 0.2, y: 0 }}
              end={{ x: 0.8, y: 1 }}
              style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
            />
          )}
          {card.kind === "buddy" && (
            <Mascot
              variant={card.variant}
              size={size * 0.7}
              mood={card.mood}
              outfit={card.outfit}
              animated={false}
            />
          )}
          {card.kind === "word" && (
            <Text
              numberOfLines={1}
              style={[
                display(Math.min(size * 0.25, (9 * (size / 10)) / card.word.length)),
                { color: card.ink },
              ]}
            >
              {card.word}
            </Text>
          )}
        </View>
      </Animated.View>
    </View>
  );
}

// Remount per level so every level starts from a clean slate.
export default function OddScreen() {
  const { level } = useLocalSearchParams();
  return <OddOneOut key={level ?? "endless"} />;
}

function OddOneOut() {
  const { width } = useWindowDimensions();
  const best = useGameStore((s) => s.best[GAME.id]);
  const recordGame = useGameStore((s) => s.recordGame);
  const challenge = useChallenge(GAME.id);
  const levelConfig = challenge.level?.config;
  const cfg = useMemo(() => ({ ...ODD_DEFAULTS, ...(levelConfig ?? {}) }), [levelConfig]);

  const [phase, setPhase] = useState("ready"); // ready | playing | over
  const [round, setRound] = useState(null);
  const [reveal, setReveal] = useState(null); // { picked, right }
  const [hud, setHud] = useState({ score: 0, streak: 0, correct: 0 });
  const [timeLeft, setTimeLeft] = useState(cfg.duration);
  const [result, setResult] = useState(null);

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
    setRound({
      ...makeRound(tier, rand.current, { modes: cfg.modes, shadeScale: cfg.shadeScale }),
      id: roundNo.current,
    });
    setReveal(null);
    busy.current = false;
  }, [cfg]);

  const finish = useCallback(() => {
    setPhase("over");
    haptic.heavy();
    const s = stats.current;
    const records = { oddStreak: s.bestStreak };
    if (challenge.level) {
      const res = challenge.complete(
        { score: s.score, correct: s.correct, streak: s.bestStreak },
        records,
      );
      setResult({ ...res, challenge: true });
      return;
    }
    const outcome = recordGame(GAME.id, s.score, { xp: 10 + Math.floor(s.score / 2), records });
    setResult({ ...outcome, correct: s.correct, bestStreak: s.bestStreak, misses: s.misses });
  }, [challenge, recordGame]);

  // Clock: ticks while playing; misses take time off by moving the end.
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
    if (phase !== "playing" || busy.current || pausedAt.current || !round) return;
    busy.current = true;
    const s = stats.current;
    if (i === round.answer) {
      s.correct++;
      s.streak++;
      s.bestStreak = Math.max(s.bestStreak, s.streak);
      s.score += multiplierFor(s.streak - 1);
      haptic.tap();
      sfx(popFor(multiplierFor(s.streak - 1)));
      if (TIER_AT.includes(s.correct) && s.correct > 0) sfx("levelup");
      setReveal({ picked: i, right: true });
      setHud({ score: s.score, streak: s.streak, correct: s.correct });
      setTimeout(deal, 220);
      return;
    }
    s.misses++;
    s.streak = 0;
    haptic.error();
    sfx("wrong");
    setReveal({ picked: i, right: false });
    setHud({ score: s.score, streak: 0, correct: s.correct });
    if (cfg.suddenDeath) {
      setTimeout(finish, 700);
      return;
    }
    endAt.current -= cfg.penalty * 1000;
    // Show the right answer for a moment before the next round.
    setTimeout(deal, 750);
  };

  const size = Math.min((width - 48 - GAP) / 2, 190);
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
        colors={["#F2EE9A", "#C9C23A"]}
        right={
          <View className="flex-row items-center">
            {hud.streak > 0 && (
              <View className="mr-1 flex-row items-center">
                <Ionicons name="flame" size={13} color="#E8E36A" />
                <Text className="ml-0.5 font-body-black text-xs text-white">{hud.streak}</Text>
              </View>
            )}
            <View
              className="rounded-full px-1.5"
              style={{ backgroundColor: "#E8E36A", borderRadius: 999 }}
            >
              <Text className="font-body-black text-xs text-ink">×{mult}</Text>
            </View>
          </View>
        }
      />

      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        {phase !== "ready" && round && (
          <>
            <Animated.View key={`p${round.id}`} entering={FadeInDown.duration(180)}>
              <View className="mb-5 rounded-full bg-white/10 px-5 py-2.5">
                <Text className="text-center font-body-black text-base text-white">
                  {round.prompt}
                </Text>
              </View>
            </Animated.View>
            <View
              style={{ width: size * 2 + GAP, flexDirection: "row", flexWrap: "wrap", gap: GAP }}
            >
              {round.cards.map((card, i) => (
                <Card
                  key={`${round.id}-${i}`}
                  index={i}
                  card={card}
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
          title="Odd One Out"
          challenge={challenge}
          onStart={start}
          startIcon="eye"
        >
          <CardText>
            Four cards, one is different. Read the question each round: colour words love to trick
            you! Get 5 in a row to raise your multiplier.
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
