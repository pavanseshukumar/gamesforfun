import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { ScrollView, Text, useWindowDimensions, View } from "react-native";
import Animated, { FadeInDown, FadeInUp } from "react-native-reanimated";

import Confetti from "../../components/Confetti";
import GameOverModal from "../../components/GameOverModal";
import { MASCOTS } from "../../components/Mascot";
import PuzzleArt from "../../components/PuzzleArt";
import SlidingBoard from "../../components/SlidingBoard";
import GameStage from "../../components/stage/GameStage";
import { AccentButton, GlassButton } from "../../components/stage/StageCard";
import { StageButton, StageHeader } from "../../components/stage/StageHud";
import { dailyXp, isSolved, mascotOfDay, slide, todaysBoard } from "../../games/daily/logic";
import { getGame } from "../../games/registry";
import { haptic } from "../../lib/haptics";
import { sfx } from "../../lib/sound";
import { dayKey } from "../../lib/progress";
import { useGameStore } from "../../store/useGameStore";
import { display, INK } from "../../theme";

const GAME = getGame("daily");
const GOLD = "#FFD84D";

function useCountdownToMidnight() {
  const calc = () => {
    const now = new Date();
    const next = new Date(now);
    next.setHours(24, 0, 0, 0);
    const secs = Math.max(0, Math.floor((next - now) / 1000));
    const hh = String(Math.floor(secs / 3600)).padStart(2, "0");
    const mm = String(Math.floor((secs % 3600) / 60)).padStart(2, "0");
    const ss = String(secs % 60).padStart(2, "0");
    return `${hh}:${mm}:${ss}`;
  };
  const [left, setLeft] = useState(calc);
  useEffect(() => {
    const id = setInterval(() => setLeft(calc()), 1000);
    return () => clearInterval(id);
  }, []);
  return left;
}

/** The last 7 days with a gold tick for each solved daily. */
function WeekStrip({ daily, today }) {
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return { key: dayKey(d), label: d.toLocaleDateString(undefined, { weekday: "narrow" }) };
  });
  return (
    <View className="flex-row justify-between">
      {days.map((d) => {
        const done = daily[d.key] != null;
        const isToday = d.key === today;
        return (
          <View key={d.key} className="items-center">
            <Text className="mb-1 font-body-bold text-[11px] text-white/55">{d.label}</Text>
            <View
              style={{
                width: 34,
                height: 34,
                borderRadius: 17,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: done ? GOLD : "rgba(255,255,255,0.08)",
                borderWidth: isToday ? 2 : 0,
                borderColor: done ? "#FFFFFF" : GOLD,
              }}
            >
              {done ? (
                <Ionicons name="checkmark" size={18} color={INK} />
              ) : (
                <View
                  style={{
                    width: 5,
                    height: 5,
                    borderRadius: 3,
                    backgroundColor: "rgba(255,255,255,0.35)",
                  }}
                />
              )}
            </View>
          </View>
        );
      })}
    </View>
  );
}

export default function DailyPuzzle() {
  const { width } = useWindowDimensions();
  const boardSize = Math.min(width - 40, 400);

  const today = dayKey();
  const variant = useMemo(() => mascotOfDay(today), [today]);
  const mascotGame = useMemo(() => ({ ...GAME, mascot: variant }), [variant]);
  const countdown = useCountdownToMidnight();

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

  const tap = (index) => {
    if (phase !== "playing") return;
    const { board: current, moves: done } = live.current;
    if (isSolved(current)) return;
    const next = slide(current, index);
    if (!next) {
      haptic.select();
      return;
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

  if (phase === "intro") {
    return (
      <GameStage theme={GAME.id} confirmExit={false}>
        <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 4, paddingBottom: 40 }}>
          <View className="flex-row items-center justify-between">
            <StageButton icon="chevron-back" label="Back" onPress={() => router.back()} />
            <View className="flex-row items-center rounded-full bg-white/10 px-4 py-2">
              <Ionicons name="calendar" size={13} color={GOLD} />
              <Text className="ml-1.5 font-body-bold text-xs text-white">{dateLabel}</Text>
            </View>
            <View style={{ width: 44 }} />
          </View>

          <Animated.View entering={FadeInDown.duration(400)}>
            <Text style={[display(54), { textAlign: "center", marginTop: 14, color: "#FFFFFF" }]}>
              Daily puzzle
            </Text>
          </Animated.View>
          <Text className="text-center font-body-bold text-base text-white/70">
            Today starring {MASCOTS[variant].name}! Same puzzle for everyone.
          </Text>

          <Animated.View
            entering={FadeInUp.delay(150)}
            style={{ alignItems: "center", marginTop: 20 }}
          >
            <View
              style={{
                borderRadius: 32,
                overflow: "hidden",
                borderWidth: 4,
                borderColor: GOLD,
                shadowColor: GOLD,
                shadowOpacity: 0.45,
                shadowRadius: 18,
                shadowOffset: { width: 0, height: 0 },
                elevation: 10,
              }}
            >
              <PuzzleArt
                variant={variant}
                size={Math.min(width - 100, 280)}
                animated
                mood="cheer"
              />
            </View>
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(250)}>
            <View className="mt-6 rounded-[28px] bg-white/10 p-5">
              {solvedToday != null ? (
                <>
                  <View className="flex-row items-center">
                    <Ionicons name="checkmark-circle" size={20} color={GOLD} />
                    <Text className="ml-1.5 font-body-black text-lg text-white">
                      Solved today in {solvedToday} moves
                    </Text>
                  </View>
                  <Text className="mt-1 font-body-semi text-sm text-white/65">
                    Next puzzle in {countdown}
                  </Text>
                </>
              ) : (
                <>
                  <Text className="font-body-black text-lg text-white">Rebuild the picture</Text>
                  <Text className="mt-1 font-body text-sm leading-5 text-white/70">
                    Tap or drag a tile next to the gap to slide it in. Your first solve today counts
                    for XP and your streak. Fewer moves, more XP!
                  </Text>
                </>
              )}
              <View className="mt-5">
                <WeekStrip daily={daily} today={today} />
              </View>
            </View>
          </Animated.View>

          <View style={{ marginTop: 22, alignItems: "center" }}>
            {solvedToday != null ? (
              <GlassButton
                title="Practice again"
                onPress={start}
                style={{ alignSelf: "stretch" }}
              />
            ) : (
              <AccentButton
                theme={GAME.id}
                title="Start puzzle"
                icon="extension-puzzle"
                onPress={start}
                style={{ alignSelf: "stretch" }}
              />
            )}
          </View>
        </ScrollView>
      </GameStage>
    );
  }

  return (
    <GameStage
      theme={GAME.id}
      confirmExit={phase === "playing" && moves > 0}
      onExitAsk={(asking) => setPaused(asking)}
    >
      <StageHeader
        title={practice ? "Practice · moves" : "Daily · moves"}
        value={moves}
        best={best}
      />

      <View className="mt-2 flex-row items-center justify-between px-4">
        <View className="flex-row items-center rounded-full bg-white/10 px-3 py-1.5">
          <Ionicons name="time" size={14} color="rgba(255,255,255,0.7)" />
          <Text className="ml-1 font-body-black text-sm text-white">
            {mm}:{ss}
          </Text>
        </View>
        <View className="flex-row items-center">
          <Text className="mr-2 font-body-bold text-xs text-white/60">Goal</Text>
          <View style={{ borderRadius: 12, overflow: "hidden", borderWidth: 2, borderColor: GOLD }}>
            <PuzzleArt variant={variant} size={52} />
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
