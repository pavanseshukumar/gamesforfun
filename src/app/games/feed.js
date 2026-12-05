import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams } from "expo-router";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Text, View } from "react-native";
import {
  GestureDetector,
  useExclusiveGestures,
  usePanGesture,
  useTapGesture,
} from "react-native-gesture-handler";
import Animated, {
  Easing,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
  ZoomIn,
} from "react-native-reanimated";

import { ChallengeResult } from "../../components/Challenge";
import GameOverModal from "../../components/GameOverModal";
import GameStage from "../../components/stage/GameStage";
import { CardText, StartCard } from "../../components/stage/StageCard";
import { StageBar, StageHeader } from "../../components/stage/StageHud";
import Mascot from "../../components/Mascot";
import { FEED_DEFAULTS } from "../../games/feed/levels";
import { createFeedGame } from "../../games/feed/logic";
import { getGame } from "../../games/registry";
import useChallenge from "../../games/useChallenge";
import { haptic } from "../../lib/haptics";
import { popFor, sfx } from "../../lib/sound";
import { useGameStore } from "../../store/useGameStore";
import { cardShadow, display } from "../../theme";

const GAME = getGame("feed");
const METRIC_UNITS = { served: "fed", score: "pts", streak: "in a row" };
const TICK_MS = 50;
const TABLE = "#C98A55";

/**
 * A plain copy of the café for drawing (the live game stays in a ref). Patience
 * is left out: it changes every tick and is drawn from a shared value instead,
 * so React only re-renders when something you can see changes.
 */
const snapshot = (cafe) => ({
  seats: cafe.seats.map((seat) => ({
    id: seat.id,
    buddy: seat.buddy,
    state: seat.state,
    want: [...seat.want],
    low: seat.state === "waiting" && seat.patience / seat.max < 0.3,
  })),
  menu: cafe.menu,
  score: cafe.score,
  served: cafe.served,
  streak: cafe.streak,
  lives: cafe.lives,
  timeLeft: Number.isFinite(cafe.timeLeft) ? Math.ceil(cafe.timeLeft) : cafe.timeLeft,
});

/** Changes only when the drawing would. */
const snapKey = (s) =>
  `${s.seats.map((t) => `${t.id}.${t.state}.${t.want.join("")}.${t.low ? 1 : 0}`).join("|")}` +
  `/${s.score}/${s.served}/${s.streak}/${s.lives}/${s.timeLeft}`;

/** Each seat's patience, 0–1 (0 when nobody is waiting). */
const patienceOf = (cafe) =>
  cafe.seats.map((seat) => (seat.state === "waiting" ? seat.patience / seat.max : 0));

/** Patience bar colour: green, then amber, then red. */
const moodColour = (f) => {
  "worklet";
  return f > 0.5 ? "#2BC46E" : f > 0.25 ? "#FFB020" : "#F0453A";
};

/** The patience bar, drawn on the UI thread from the shared `bars` array. */
function PatienceBar({ bars, index, width }) {
  const style = useAnimatedStyle(() => {
    const f = bars.value[index] ?? 0;
    return { width: `${f * 100}%`, backgroundColor: moodColour(f) };
  });
  return (
    <View className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#F3E9E0]" style={{ width }}>
      <Animated.View style={[{ height: "100%", borderRadius: 99 }, style]} />
    </View>
  );
}

/** The café front: a scalloped awning and a sign, above the table. */
function CafeFront({ width, height }) {
  const stripes = Math.max(6, Math.round(width / 46));
  const sw = width / stripes;
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, width, height }}>
      <View style={{ flexDirection: "row" }}>
        {Array.from({ length: stripes }, (_, i) => (
          <View
            key={i}
            style={{
              width: sw,
              height: 44,
              backgroundColor: i % 2 ? "#FFFFFF" : "#FF7E5F",
              borderBottomLeftRadius: sw / 2,
              borderBottomRightRadius: sw / 2,
            }}
          />
        ))}
      </View>
      <View className="mt-4 items-center">
        <View style={{ width: 2, height: 14, backgroundColor: "#8A5A3A" }} />
        <View
          style={[cardShadow, { backgroundColor: "#3B2A22" }]}
          className="items-center rounded-2xl px-5 py-2"
        >
          <Text style={[display(24), { color: "#FFF3E0" }]}>Buddy Café</Text>
          <Text className="font-body-bold text-[11px] text-[#FFD9B0]">open for snacks</Text>
        </View>
      </View>
    </View>
  );
}

/** A "+12" that floats up from a fed buddy. */
function Floater({ text }) {
  const y = useSharedValue(0);
  const o = useSharedValue(1);
  useEffect(() => {
    y.set(withTiming(-46, { duration: 800, easing: Easing.out(Easing.cubic) }));
    o.set(withDelay(450, withTiming(0, { duration: 350 })));
  }, [y, o]);
  const style = useAnimatedStyle(() => ({
    opacity: o.value,
    transform: [{ translateY: y.value }],
  }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", top: 0 }, style]}>
      <Text
        style={[
          display(26),
          {
            color: "#FFFFFF",
            textShadowColor: "#FF9F6B",
            textShadowRadius: 10,
            textShadowOffset: { width: 0, height: 0 },
          },
        ]}
      >
        {text}
      </Text>
    </Animated.View>
  );
}

/** One place at the table: the buddy, their order bubble and patience bar. */
const Seat = memo(function Seat({ seat, index, bars, width, mascot, shake, floater, highlight }) {
  const shakeX = useSharedValue(0);
  useEffect(() => {
    if (!shake) return;
    const t = { duration: 50 };
    shakeX.set(
      withSequence(withTiming(-9, t), withTiming(9, t), withTiming(-6, t), withTiming(0, t)),
    );
  }, [shake, shakeX]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: shakeX.value }] }));

  const mood =
    seat.state === "happy" ? "cheer" : seat.state === "upset" || seat.low ? "wow" : "happy";
  const bubble = seat.state === "waiting" ? seat.want.join(" ") : null;

  return (
    <View
      style={{ width, alignItems: "center", justifyContent: "flex-end" }}
      accessibilityRole="button"
      accessibilityLabel={
        seat.state === "waiting" ? `Buddy wants ${seat.want.join(" and ")}` : "Empty seat"
      }
    >
      {seat.state !== "empty" && seat.buddy && (
        <Animated.View
          key={`buddy-${seat.id}`}
          entering={ZoomIn.duration(260)}
          exiting={FadeOut.duration(250)}
          style={{ alignItems: "center" }}
        >
          <Animated.View style={[{ alignItems: "center" }, style]}>
            {/* order bubble */}
            <View
              style={[
                cardShadow,
                {
                  borderWidth: 3,
                  borderColor: highlight ? "#F0653E" : "#FFFFFF",
                },
              ]}
              className="mb-1 items-center rounded-2xl bg-white px-2.5 pb-1.5 pt-1"
            >
              {bubble ? (
                <Text style={{ fontSize: Math.min(30, width * 0.26) }}>{bubble}</Text>
              ) : (
                <Ionicons
                  name={seat.state === "happy" ? "happy" : "sad"}
                  size={Math.min(30, width * 0.26)}
                  color={seat.state === "happy" ? "#1FB865" : "#F0453A"}
                />
              )}
              <PatienceBar bars={bars} index={index} width={width * 0.5} />
            </View>
            <Mascot variant={seat.buddy} size={mascot} mood={mood} delay={seat.id * 137} />
          </Animated.View>
        </Animated.View>
      )}
      {seat.state === "empty" && (
        <View
          style={{ width: mascot * 0.7, height: mascot * 0.45, marginBottom: 4 }}
          className="rounded-t-3xl bg-white/10"
        />
      )}
      {floater && <Floater key={`floater-${floater.n}`} text={floater.text} />}
    </View>
  );
});

/** A plate on the tray. Touches are handled by the board's one gesture. */
const Plate = memo(function Plate({ food, size, selected }) {
  return (
    <View
      accessibilityRole="button"
      accessibilityLabel={`Snack ${food}`}
      style={[
        cardShadow,
        {
          width: size,
          height: size,
          borderRadius: size,
          backgroundColor: "#FFFFFF",
          borderWidth: 4,
          borderColor: selected ? "#F0653E" : "#FFE9D2",
          alignItems: "center",
          justifyContent: "center",
        },
      ]}
    >
      <Text style={{ fontSize: size * 0.5 }}>{food}</Text>
    </View>
  );
});

// Remount per level so every level starts from a clean slate.
export default function FeedScreen() {
  const { level } = useLocalSearchParams();
  return <Feed key={level ?? "endless"} />;
}

function Feed() {
  const best = useGameStore((s) => s.best[GAME.id]);
  const recordGame = useGameStore((s) => s.recordGame);
  const challenge = useChallenge(GAME.id);
  const levelConfig = challenge.level?.config;
  const cfg = useMemo(() => ({ ...FEED_DEFAULTS, ...(levelConfig ?? {}) }), [levelConfig]);

  const [phase, setPhase] = useState("ready"); // ready | playing | over
  const game = useRef(null);
  const [g, setSnap] = useState(null); // what's on screen, copied from `game` each tick
  const [stage, setStage] = useState(null);
  const [selected, setSelected] = useState(null);
  const [dragging, setDragging] = useState(null); // { food, x, y }: the snack in your hand
  const [shakes, setShakes] = useState({}); // seat → n
  const [floaters, setFloaters] = useState({}); // seat → { text, n }
  const [result, setResult] = useState(null);
  const dragX = useSharedValue(0);
  const dragY = useSharedValue(0);
  const bars = useSharedValue([]); // each seat's patience, 0–1
  const lastKey = useRef("");
  const down = useRef({ x: 0, y: 0, plate: -1 });
  const events = useRef(0);
  const [paused, setPaused] = useState(false); // "Leave the game?" is open
  const clock = useSharedValue(1);

  const seats = g?.seats ?? [];
  const menu = g?.menu ?? [];

  // Layout inside the stage: buddies along the top, the tray along the bottom.
  const W = stage?.w ?? 0;
  const H = stage?.h ?? 0;
  const seatW = seats.length ? W / seats.length : W;
  const mascot = Math.min(seatW * 0.78, H * 0.26, 120);
  const perRow = menu.length > 4 ? Math.ceil(menu.length / 2) : menu.length;
  const trayRows = menu.length ? Math.ceil(menu.length / perRow) : 1;
  const plate = Math.min(84, (W - 32) / Math.max(perRow, 1) - 14);
  const trayH = trayRows * (plate + 14) + 18;
  const trayTop = H - trayH;
  const plateCentre = (i) => {
    const r = Math.floor(i / perRow);
    const inRow = Math.min(perRow, menu.length - r * perRow);
    const gap = (W - inRow * plate) / (inRow + 1);
    const c = i % perRow;
    return {
      x: gap + c * (plate + gap) + plate / 2,
      y: trayTop + 16 + r * (plate + 14) + plate / 2,
    };
  };

  const finish = useCallback(
    (cafe) => {
      setPhase("over");
      setDragging(null);
      const stats = { served: cafe.served, score: cafe.score, streak: cafe.bestStreak };
      setTimeout(() => {
        if (challenge.level) {
          const res = challenge.complete(stats, {});
          setResult({ ...res, challenge: true });
          return;
        }
        const outcome = recordGame(GAME.id, cafe.score, { xp: 10 + Math.floor(cafe.score / 10) });
        setResult({ ...outcome, ...stats });
      }, 500);
    },
    [challenge, recordGame],
  );

  /** Redraws only when something visible changed. */
  const show = useCallback((cafe) => {
    const next = snapshot(cafe);
    const key = snapKey(next);
    if (key === lastKey.current) return;
    lastKey.current = key;
    setSnap(next);
  }, []);

  const handle = useCallback((list) => {
    for (const e of list) {
      events.current += 1;
      const n = events.current;
      if (e.type === "arrive") sfx("tap");
      else if (e.type === "served") {
        sfx(popFor(Math.min(4, e.streak)));
        haptic.success();
        setFloaters((f) => ({ ...f, [e.seat]: { text: `+${e.points}`, n } }));
      } else if (e.type === "partial") {
        sfx("select");
        haptic.tap();
        setFloaters((f) => ({ ...f, [e.seat]: { text: "+3", n } }));
      } else if (e.type === "wrong") {
        sfx("wrong");
        haptic.error();
        setShakes((s) => ({ ...s, [e.seat]: n }));
      } else if (e.type === "upset") {
        sfx("warn");
        haptic.error();
        setShakes((s) => ({ ...s, [e.seat]: n }));
      } else if (e.type === "time") sfx("win");
      else if (e.type === "out") sfx("gameover");
    }
  }, []);

  // The café clock.
  useEffect(() => {
    if (phase !== "playing" || paused) return undefined;
    let last = Date.now();
    const id = setInterval(() => {
      const now = Date.now();
      const cafe = game.current;
      handle(cafe.tick(Math.min(0.2, (now - last) / 1000)));
      last = now;
      bars.set(patienceOf(cafe));
      if (cafe.config.duration) clock.set(cafe.timeLeft / cafe.config.duration);
      show(cafe);
      if (cafe.over) {
        clearInterval(id);
        finish(cafe);
      }
    }, TICK_MS);
    return () => clearInterval(id);
  }, [phase, paused, finish, handle, bars, clock, show]);

  // "Leave the game?" freezes the café until you stay.
  const onExitAsk = useCallback(
    (asking) => {
      if (phase !== "playing") return;
      setPaused(asking);
      if (asking) setDragging(null);
    },
    [phase],
  );

  const serve = (seatIndex, food) => {
    const cafe = game.current;
    if (!cafe || phase !== "playing" || paused) return;
    cafe.serve(seatIndex, food);
    handle(cafe.tick(0));
    setSelected(null);
    bars.set(patienceOf(cafe));
    show(cafe);
  };

  const seatAt = (x, y) => {
    if (y > trayTop - 6 || y < 0) return -1;
    const i = Math.floor(x / seatW);
    return i >= 0 && i < seats.length ? i : -1;
  };

  /** The plate under (x, y), with a little slack for small fingers. */
  const plateAt = (x, y) => {
    const reach = plate / 2 + 10;
    for (let i = 0; i < menu.length; i += 1) {
      const c = plateCentre(i);
      if (Math.hypot(x - c.x, y - c.y) <= reach) return i;
    }
    return -1;
  };

  const live = phase === "playing" && !paused;

  // One gesture for the whole board (stable, so it never re-attaches mid-drag):
  // drag a plate to a buddy, or tap a plate and then tap the buddy.
  const pan = usePanGesture({
    runOnJS: true,
    minDistance: 6,
    // Measure from touch-down: the pan's translation only starts once it activates.
    onBegin: (e) => {
      down.current = { x: e.x, y: e.y, plate: live ? plateAt(e.x, e.y) : -1 };
    },
    onActivate: (e) => {
      const d = down.current;
      if (d.plate < 0) return;
      const c = plateCentre(d.plate);
      dragX.set(e.x - d.x);
      dragY.set(e.y - d.y);
      setDragging({ food: menu[d.plate], x: c.x, y: c.y });
      setSelected(null);
      haptic.tap();
    },
    onUpdate: (e) => {
      const d = down.current;
      if (d.plate < 0) return;
      dragX.set(e.x - d.x);
      dragY.set(e.y - d.y);
    },
    onDeactivate: (e) => {
      const d = down.current;
      down.current = { x: 0, y: 0, plate: -1 };
      if (d.plate < 0) return;
      setDragging(null);
      const c = plateCentre(d.plate);
      const seat = seatAt(c.x + e.x - d.x, c.y + e.y - d.y);
      if (seat >= 0) serve(seat, menu[d.plate]);
    },
  });
  const tap = useTapGesture({
    runOnJS: true,
    onActivate: (e) => {
      if (!live) return;
      const p = plateAt(e.x, e.y);
      if (p >= 0) {
        haptic.select();
        setSelected((cur) => (cur === menu[p] ? null : menu[p]));
        return;
      }
      const seat = seatAt(e.x, e.y);
      if (seat >= 0 && selected != null && seats[seat].state === "waiting") serve(seat, selected);
    },
  });
  const board = useExclusiveGestures(pan, tap);

  const start = () => {
    game.current = createFeedGame(cfg, (Date.now() % 100000) + 1);
    lastKey.current = "";
    bars.set(patienceOf(game.current));
    clock.set(1);
    setSelected(null);
    setShakes({});
    setFloaters({});
    setResult(null);
    setPhase("playing");
    setSnap(snapshot(game.current));
    sfx("go");
  };

  const dragStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: dragX.value }, { translateY: dragY.value }, { scale: 1.15 }],
  }));

  const timeLeft = g && cfg.duration ? g.timeLeft : null;
  const ratio = timeLeft == null ? 1 : timeLeft / cfg.duration;
  const lives = Math.max(0, g?.lives ?? cfg.lives);

  return (
    <GameStage theme={GAME.id} confirmExit={phase !== "ready"} onExitAsk={onExitAsk}>
      <StageHeader
        title={challenge.level ? `Level ${challenge.n}` : GAME.title}
        value={g?.score ?? 0}
        best={challenge.level ? challenge.bestLabel : best}
      />
      {timeLeft != null && (
        <StageBar
          icon="time"
          text={`${timeLeft}s`}
          warn={ratio < 0.2}
          progress={clock}
          colors={["#FFD3A8", "#FF9F6B"]}
          right={null}
        />
      )}
      <View className="mt-1.5 flex-row items-center justify-between px-4">
        <View className="flex-row items-center">
          {Array.from({ length: cfg.lives }, (_, i) => (
            <Ionicons
              key={i}
              name="heart"
              size={18}
              color={i < lives ? "#FF4D6D" : "rgba(255,255,255,0.18)"}
              style={{ marginRight: 2 }}
            />
          ))}
        </View>
        <View className="flex-row items-center gap-2">
          {(g?.streak ?? 0) >= 2 && (
            <View className="flex-row items-center rounded-full bg-white/10 px-2.5 py-1">
              <Ionicons name="flame" size={12} color="#FF9F6B" />
              <Text className="ml-0.5 font-body-black text-xs text-white">×{g.streak}</Text>
            </View>
          )}
          <View className="flex-row items-center rounded-full bg-white/10 px-3 py-1">
            <Ionicons name="restaurant" size={12} color="#FFD3A8" />
            <Text className="ml-1 font-body-black text-xs text-white">{g?.served ?? 0} fed</Text>
          </View>
        </View>
      </View>

      <GestureDetector gesture={board}>
        <View
          style={{ flex: 1, marginTop: 8 }}
          onLayout={(e) =>
            setStage({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })
          }
        >
          {phase !== "ready" && stage && g && (
            <>
              <CafeFront width={W} height={trayTop} />
              {/* the table */}
              <View
                style={{
                  position: "absolute",
                  left: 12,
                  right: 12,
                  top: trayTop - 40 - mascot * 0.15,
                  height: 26,
                  borderRadius: 14,
                  backgroundColor: TABLE,
                }}
              />
              <View
                style={{
                  position: "absolute",
                  left: 0,
                  right: 0,
                  top: 0,
                  height: trayTop - 30,
                  flexDirection: "row",
                  alignItems: "flex-end",
                }}
              >
                {seats.map((seat, i) => (
                  <Seat
                    key={i}
                    seat={seat}
                    index={i}
                    bars={bars}
                    width={seatW}
                    mascot={mascot}
                    shake={shakes[i]}
                    floater={floaters[i]}
                    highlight={selected != null && seat.state === "waiting"}
                  />
                ))}
              </View>

              {/* the tray */}
              <View
                style={{
                  position: "absolute",
                  left: 12,
                  right: 12,
                  top: trayTop,
                  bottom: 8,
                  borderRadius: 28,
                  backgroundColor: "rgba(255,255,255,0.08)",
                  borderWidth: 1,
                  borderColor: "rgba(255,255,255,0.12)",
                }}
              />
              {menu.map((food, i) => {
                const c = plateCentre(i);
                const lifted = dragging?.food === food;
                return (
                  <View
                    key={food}
                    style={{
                      position: "absolute",
                      left: c.x - plate / 2,
                      top: c.y - plate / 2,
                      opacity: lifted ? 0.35 : 1,
                    }}
                  >
                    <Plate food={food} size={plate} selected={selected === food} />
                  </View>
                );
              })}

              {/* the snack following your finger */}
              {dragging && (
                <Animated.View
                  pointerEvents="none"
                  style={[
                    {
                      position: "absolute",
                      left: dragging.x - plate / 2,
                      top: dragging.y - plate / 2,
                      width: plate,
                      height: plate,
                      alignItems: "center",
                      justifyContent: "center",
                    },
                    dragStyle,
                  ]}
                >
                  <Text style={{ fontSize: plate * 0.62 }}>{dragging.food}</Text>
                </Animated.View>
              )}
            </>
          )}
        </View>
      </GestureDetector>

      {phase === "ready" && (
        <StartCard
          theme={GAME.id}
          gameId={GAME.id}
          mascot={GAME.mascot}
          title="Snack time!"
          challenge={challenge}
          onStart={start}
          startLabel="Open the café"
          startIcon="restaurant"
        >
          <CardText>
            Drag the snack each buddy asks for onto them, or tap a snack and then the buddy. Each
            one that leaves hungry costs a heart.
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
          title={g?.lives > 0 ? "Café closed!" : "Out of hearts!"}
          game={GAME}
          score={g?.score ?? 0}
          best={best}
          result={result}
          mood={g?.lives > 0 ? "success" : undefined}
          onPlayAgain={start}
          extra={
            <Text className="mt-2 font-body-semi text-sm text-ink-mute">
              {result.served} buddies fed · best streak {result.streak}
            </Text>
          }
        />
      )}
    </GameStage>
  );
}
