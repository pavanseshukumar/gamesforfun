import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Animated, { FadeInDown, FadeInUp } from "react-native-reanimated";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";

import { BuddyButton, Glass, GLASS, GOLD, Kicker, MUTED } from "../../components/BuddyPage";
import Confetti from "../../components/Confetti";
import { PuzzleStreak, useCountdownToMidnight, WeekStrip } from "../../components/daily/DailyBits";
import GameOverModal from "../../components/GameOverModal";
import { MASCOTS } from "../../components/Mascot";
import { auraColour } from "../../components/onboarding/BuddyField";
import PuzzleArt from "../../components/PuzzleArt";
import SlidingBoard from "../../components/SlidingBoard";
import GameStage from "../../components/stage/GameStage";
import { GlassButton } from "../../components/stage/StageCard";
import { StageButton, StageHeader } from "../../components/stage/StageHud";
import {
  dailyStreak,
  dailyXp,
  isSolved,
  mascotOfDay,
  slide,
  todaysBoard,
} from "../../games/daily/logic";
import { getGame } from "../../games/registry";
import { haptic } from "../../lib/haptics";
import { sfx } from "../../lib/sound";
import { dayKey } from "../../lib/progress";
import { useGameStore } from "../../store/useGameStore";
import { display, FONTS, INK } from "../../theme";

const GAME = getGame("daily");

/** Today's buddy's colour as a soft light behind the picture. */
function DailyAura({ colour, cy }) {
  return (
    <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
      <Defs>
        <RadialGradient id="daily-aura" cx="50%" cy={cy} rx="75%" ry="32%" fx="50%" fy={cy}>
          <Stop offset="0" stopColor={colour} stopOpacity="0.42" />
          <Stop offset="0.55" stopColor={colour} stopOpacity="0.12" />
          <Stop offset="1" stopColor={colour} stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#daily-aura)" />
    </Svg>
  );
}

export default function DailyPuzzle() {
  const { width } = useWindowDimensions();
  const boardSize = Math.min(width - 40, 400);

  const today = dayKey();
  const variant = useMemo(() => mascotOfDay(today), [today]);
  const mascotGame = useMemo(() => ({ ...GAME, mascot: variant }), [variant]);
  const countdown = useCountdownToMidnight();
  const aura = auraColour(variant);

  const daily = useGameStore((s) => s.daily);
  const best = useGameStore((s) => s.best[GAME.id]);
  const recordGame = useGameStore((s) => s.recordGame);
  const recordDaily = useGameStore((s) => s.recordDaily);
  const solvedToday = daily[today];

  const [phase, setPhase] = useState("intro"); // intro | playing | solved
  const [board, setBoard] = useState(() => todaysBoard(today));
  const [moves, setMoves] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [showNumbers, setShowNumbers] = useState(true);
  const [result, setResult] = useState(null);
  const [practice, setPractice] = useState(false);
  const [paused, setPaused] = useState(false); // "Leave the game?" is open
  const started = phase === "playing" && moves > 0 && !paused;
  // The live board and move count: two quick slides must each see the board the
  // previous one left, not the last render's.
  const live = useRef({ board: todaysBoard(today), moves: 0 });

  // The clock starts on the first move and stops when the picture is complete.
  useEffect(() => {
    if (!started) return undefined;
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [started]);

  const start = () => {
    const fresh = todaysBoard(today);
    live.current = { board: fresh, moves: 0 };
    setPractice(solvedToday != null);
    setBoard(fresh);
    setMoves(0);
    setSeconds(0);
    setResult(null);
    setPhase("playing");
  };

  // Returns whether the tile moved (SlidingBoard glides a refused tile back).
  const tap = (index) => {
    if (phase !== "playing") return false;
    const { board: current, moves: done } = live.current;
    if (isSolved(current)) return false;
    const next = slide(current, index);
    if (!next) {
      haptic.select();
      return false;
    }
    haptic.tap();
    sfx("slide");
    const nextMoves = done + 1;
    live.current = { board: next, moves: nextMoves };
    setBoard(next);
    setMoves(nextMoves);

    if (isSolved(next)) {
      setPhase("solved");
      haptic.success();
      sfx("solved");
      let outcome = { isNewBest: false, xpGained: 0, levelUp: null };
      if (!practice) {
        outcome = recordGame(GAME.id, nextMoves, { lowerIsBetter: true, xp: dailyXp(nextMoves) });
        recordDaily(today, nextMoves);
      }
      setTimeout(() => setResult(outcome), 1500);
    }
  };

  const mm = Math.floor(seconds / 60);
  const ss = String(seconds % 60).padStart(2, "0");
  const dateLabel = new Date().toLocaleDateString(undefined, {
    weekday: "long",
    month: "short",
    day: "numeric",
  });

  const backdrop = <DailyAura colour={aura} cy={phase === "intro" ? "36%" : "52%"} />;

  if (phase === "intro") {
    const solved = solvedToday != null;
    // Full content width, like the glass panels: screen padding 20 each side, frame 8 + 1.
    const art = width - 40 - 18;
    return (
      <GameStage theme={GAME.id} confirmExit={false} backdrop={backdrop}>
        <ScrollView
          contentContainerStyle={{ padding: 20, paddingTop: 4, paddingBottom: 16 }}
          showsVerticalScrollIndicator={false}
        >
          <View className="flex-row items-center">
            <StageButton icon="chevron-back" label="Back" onPress={() => router.back()} />
          </View>

          <Animated.View entering={FadeInDown.duration(400)} style={{ alignItems: "center" }}>
            <Text style={[styles.kicker, { color: GOLD }]}>Daily puzzle · {dateLabel}</Text>
            <Text
              accessibilityRole="header"
              style={[display(40), { textAlign: "center", marginTop: 2, color: "#FFFFFF" }]}
            >
              {MASCOTS[variant].name}’s picture
            </Text>
            <Text className="text-center font-body-semi text-base" style={{ color: MUTED }}>
              The same puzzle for everyone today.
            </Text>
          </Animated.View>

          {/* Today's picture in a glass frame, lit by its buddy's colour. */}
          <Animated.View
            entering={FadeInUp.duration(420).delay(120)}
            style={{ alignItems: "center", marginTop: 22, marginBottom: solved ? 14 : 0 }}
          >
            <View
              style={{
                padding: 8,
                borderRadius: 38,
                backgroundColor: "rgba(255,255,255,0.08)",
                borderWidth: 1,
                borderColor: "rgba(255,255,255,0.16)",
                shadowColor: aura,
                shadowOpacity: 0.6,
                shadowRadius: 26,
                shadowOffset: { width: 0, height: 0 },
                elevation: 12,
              }}
            >
              <View style={{ borderRadius: 30, overflow: "hidden" }}>
                <PuzzleArt variant={variant} size={art} animated mood="cheer" />
              </View>
            </View>
            {solved && (
              <View
                className="flex-row items-center rounded-full px-4 py-1.5"
                style={{ position: "absolute", bottom: -14, backgroundColor: GOLD }}
              >
                <Ionicons name="checkmark-circle" size={16} color={INK} />
                <Text className="ml-1.5 font-body-black text-sm text-ink">
                  Solved in {solvedToday} moves
                </Text>
              </View>
            )}
          </Animated.View>

          <Animated.View entering={FadeInDown.duration(360).delay(220)}>
            <Glass style={{ marginTop: 22 }}>
              <View className="mb-3 flex-row items-center justify-between">
                <Kicker style={{ marginBottom: 0 }}>This week</Kicker>
                <PuzzleStreak streak={dailyStreak(daily, today)} />
              </View>
              <WeekStrip daily={daily} today={today} />
            </Glass>
            {solved ? (
              <Glass style={{ marginTop: 12, alignItems: "center" }}>
                <Kicker style={{ marginLeft: 0, marginBottom: 0 }}>Next puzzle in</Kicker>
                <Text style={[display(40), { color: "#FFFFFF", fontVariant: ["tabular-nums"] }]}>
                  {countdown}
                </Text>
              </Glass>
            ) : (
              <Glass style={{ marginTop: 12 }}>
                <Kicker>How to play</Kicker>
                <Text
                  className="font-body-semi text-sm leading-5"
                  style={{ color: "rgba(255,255,255,0.8)", marginHorizontal: 4 }}
                >
                  Tap or drag a tile next to the gap to slide it in. Your first solve today earns XP
                  and keeps your streak. Fewer moves, more XP!
                </Text>
              </Glass>
            )}
          </Animated.View>
        </ScrollView>
        {/* The main action stays in reach while the page scrolls above it. */}
        <Animated.View
          entering={FadeInDown.duration(320).delay(320)}
          style={{ paddingHorizontal: 20, paddingTop: 10, paddingBottom: 8 }}
        >
          {solved ? (
            <GlassButton title="Practice again" onPress={start} />
          ) : (
            <BuddyButton
              buddy={variant}
              title="Start puzzle"
              icon="extension-puzzle"
              onPress={start}
            />
          )}
        </Animated.View>
      </GameStage>
    );
  }

  return (
    <GameStage
      theme={GAME.id}
      confirmExit={phase === "playing" && moves > 0}
      onExitAsk={(asking) => setPaused(asking)}
      backdrop={backdrop}
    >
      <StageHeader
        title={practice ? "Practice · moves" : "Daily · moves"}
        value={moves}
        best={best}
      />

      <View className="mt-2 flex-row items-center justify-between px-4">
        <View
          className="flex-row items-center rounded-full px-3.5 py-2"
          style={[GLASS, { borderRadius: 99 }]}
        >
          <Ionicons name="time" size={14} color={MUTED} />
          <Text className="ml-1 font-body-black text-sm text-white">
            {mm}:{ss}
          </Text>
        </View>
        <View className="flex-row items-center">
          <Text style={[styles.kicker, { color: MUTED, marginRight: 8 }]}>Goal</Text>
          <View style={[GLASS, { padding: 3, borderRadius: 15 }]}>
            <View style={{ borderRadius: 12, overflow: "hidden" }}>
              <PuzzleArt variant={variant} size={52} />
            </View>
          </View>
        </View>
      </View>

      <View className="flex-1 items-center justify-center">
        <SlidingBoard
          board={board}
          variant={variant}
          boardSize={boardSize}
          showNumbers={showNumbers}
          solved={phase === "solved"}
          onTap={tap}
          dark
        />
        {phase === "solved" && <Confetti />}
      </View>

      <View className="flex-row items-center justify-center pb-4">
        <StageButton
          icon={showNumbers ? "eye" : "eye-off"}
          label={showNumbers ? "Hide numbers" : "Show numbers"}
          onPress={() => setShowNumbers((v) => !v)}
        />
      </View>

      {result && (
        <GameOverModal
          mood="success"
          title={practice ? "Practice solved!" : "Puzzle solved!"}
          game={mascotGame}
          score={moves}
          best={best}
          result={result}
          onPlayAgain={start}
          extra={
            <Text className="mt-2 font-body-semi text-sm text-ink-mute">
              Time: {mm}:{ss} · next puzzle in {countdown}
            </Text>
          }
        />
      )}
    </GameStage>
  );
}

const styles = StyleSheet.create({
  kicker: {
    fontFamily: FONTS.black,
    fontSize: 12,
    letterSpacing: 1.4,
    textTransform: "uppercase",
    textAlign: "center",
  },
});
