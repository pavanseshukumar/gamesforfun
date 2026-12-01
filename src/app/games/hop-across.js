import { LinearGradient } from "expo-linear-gradient";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Text, View } from "react-native";
import Animated, {
  FadeInDown,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  ZoomIn,
} from "react-native-reanimated";
import Svg, { Circle, Ellipse, Path } from "react-native-svg";

import { PrimaryButton } from "../../components/Buttons";
import GameHeader from "../../components/GameHeader";
import GameOverModal from "../../components/GameOverModal";
import GradientScreen from "../../components/GradientScreen";
import Mascot from "../../components/Mascot";
import {
  createHopWorld,
  FLY_POINTS,
  GOLD_POINTS,
  HOP_DEFAULTS,
  ISLAND_EVERY,
  KIND,
  MAX_PADS,
  POSE_HEAD,
  POSE_SLOT,
  ROW_H,
  STEP_S,
  VIS_ROWS,
  W,
} from "../../games/hopAcross/world";
import { getGame } from "../../games/registry";
import { haptic } from "../../lib/haptics";
import { popFor, sfx } from "../../lib/sound";
import { useGameStore } from "../../store/useGameStore";
import { cardShadow, display } from "../../theme";

const GAME = getGame("hop-across");
const PAD_W = 112; // world width the round sprites (pads, turtles) are drawn at
const ENDINGS = {
  splash: "Splash!",
  sank: "The pad sank!",
  swept: "Swept away!",
  dived: "The turtle dived!",
  time: "Time's up!",
};
const STEP_MS = STEP_S * 1000;

/** Where a world y lands on screen: Hop's row sits low, rows ahead go up. */
function screenY(worldY, cam, rowPx, baseY) {
  "worklet";
  return baseY - ((worldY - cam) / ROW_H) * rowPx;
}

function LilyPad({ size }) {
  return (
    <Svg width={size} height={size * 0.62} viewBox="0 0 100 62">
      <Ellipse cx={50} cy={34} rx={48} ry={27} fill="#1F9E5A" />
      <Path
        d="M50 31 L50 8 Q72 6 94 26 Q98 34 94 42 Q72 62 50 60 Q28 62 6 42 Q2 34 6 26 Q26 8 42 7 Z"
        fill="#37C46F"
      />
      <Path d="M50 31 L52 6 L62 7 Z" fill="#2FB0D6" />
      <Path
        d="M50 31 L24 18 M50 31 L76 18 M50 31 L20 44 M50 31 L80 44 M50 31 L50 56"
        stroke="#7EE29F"
        strokeWidth={2.4}
        strokeLinecap="round"
      />
      <Ellipse cx={34} cy={20} rx={9} ry={4} fill="#FFFFFF" opacity={0.35} />
    </Svg>
  );
}

/** A swimming turtle seen from above: patterned shell, flippers and a little head. */
function Turtle({ size }) {
  return (
    <Svg width={size} height={size * 0.62} viewBox="0 0 100 62">
      <Ellipse cx={22} cy={14} rx={10} ry={6} fill="#5DBB63" />
      <Ellipse cx={78} cy={14} rx={10} ry={6} fill="#5DBB63" />
      <Ellipse cx={22} cy={50} rx={10} ry={6} fill="#5DBB63" />
      <Ellipse cx={78} cy={50} rx={10} ry={6} fill="#5DBB63" />
      <Circle cx={93} cy={32} r={8} fill="#5DBB63" />
      <Circle cx={96} cy={29} r={1.6} fill="#1A1A2E" />
      <Ellipse cx={50} cy={32} rx={40} ry={26} fill="#8A5A2B" />
      <Ellipse cx={50} cy={31} rx={34} ry={21} fill="#B07A3E" />
      <Path
        d="M50 14 L62 22 L62 40 L50 48 L38 40 L38 22 Z"
        fill="#C99555"
        stroke="#8A5A2B"
        strokeWidth={2}
      />
      <Path
        d="M38 22 L24 26 M62 22 L76 26 M38 40 L24 37 M62 40 L76 37"
        stroke="#8A5A2B"
        strokeWidth={2}
        strokeLinecap="round"
      />
      <Ellipse cx={40} cy={18} rx={8} ry={3} fill="#FFFFFF" opacity={0.3} />
    </Svg>
  );
}

function Bubbles({ size }) {
  return (
    <Svg width={size} height={size * 0.62} viewBox="0 0 100 62">
      <Circle cx={18} cy={12} r={5} fill="none" stroke="#FFFFFF" strokeWidth={2.4} />
      <Circle cx={84} cy={10} r={4} fill="none" stroke="#FFFFFF" strokeWidth={2.4} />
      <Circle cx={90} cy={46} r={6} fill="none" stroke="#FFFFFF" strokeWidth={2.4} />
      <Circle cx={10} cy={44} r={3.5} fill="none" stroke="#FFFFFF" strokeWidth={2.4} />
    </Svg>
  );
}

function Fly({ size, gold }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Ellipse cx={13} cy={14} rx={9} ry={6} fill={gold ? "#FFF3B0" : "#D9F4FF"} opacity={0.9} />
      <Ellipse cx={27} cy={14} rx={9} ry={6} fill={gold ? "#FFF3B0" : "#D9F4FF"} opacity={0.9} />
      <Ellipse cx={20} cy={23} rx={8} ry={9} fill={gold ? "#FFB800" : "#2A2A3A"} />
      <Ellipse cx={17} cy={19} rx={2.4} ry={2.4} fill={gold ? "#8A4B00" : "#FF5C5C"} />
      <Ellipse cx={23} cy={19} rx={2.4} ry={2.4} fill={gold ? "#8A4B00" : "#FF5C5C"} />
    </Svg>
  );
}

/** A floating log: a rounded trunk with bark lines and cut ends. */
function Log({ width, height }) {
  return (
    <View
      style={{
        width,
        height,
        borderRadius: height / 2,
        backgroundColor: "#9C5F33",
        borderWidth: 3,
        borderColor: "#7A4524",
        justifyContent: "center",
        overflow: "hidden",
      }}
    >
      <View
        style={{
          height: 4,
          marginHorizontal: height * 0.6,
          borderRadius: 2,
          backgroundColor: "#B97A47",
        }}
      />
      <View
        style={{
          height: 3,
          marginTop: 6,
          marginHorizontal: height * 0.9,
          borderRadius: 2,
          backgroundColor: "#7A4524",
          opacity: 0.6,
        }}
      />
      <View
        style={{
          position: "absolute",
          right: 4,
          width: height - 14,
          height: height - 14,
          borderRadius: height,
          backgroundColor: "#D9A066",
          borderWidth: 3,
          borderColor: "#B97A47",
        }}
      />
    </View>
  );
}

/** The resting island: sand ring, grass and a few flowers. */
function Island({ width, height }) {
  const flowers = [0.14, 0.3, 0.7, 0.86];
  return (
    <View
      style={{
        width,
        height,
        borderRadius: height / 2,
        backgroundColor: "#F2D18B",
        padding: 6,
      }}
    >
      <View style={{ flex: 1, borderRadius: height / 2, backgroundColor: "#7BD88F" }}>
        {flowers.map((f, i) => (
          <View
            key={f}
            style={{
              position: "absolute",
              left: f * (width - 12) - 6,
              top: i % 2 ? height * 0.18 : height * 0.5,
              width: 12,
              height: 12,
              borderRadius: 6,
              backgroundColor: i % 2 ? "#FFD84D" : "#FF8FB1",
              borderWidth: 2,
              borderColor: "#FFFFFF",
            }}
          />
        ))}
      </View>
    </View>
  );
}

/**
 * One slot: row s (from the row behind Hop), item j. What the row is made of
 * comes from React (it only changes as Hop moves on); where it is comes from
 * the poses every frame.
 */
function RowItem({ poses, slot, sx, rowPx, baseY, spec }) {
  const o = POSE_HEAD + slot * POSE_SLOT;
  const s = Math.floor(slot / MAX_PADS);
  const kind = spec?.kind ?? -1;
  const round = PAD_W * sx;
  const wide = (spec?.w ?? 0) * sx;

  const place = useAnimatedStyle(() => {
    const p = poses.value;
    const w = p[o + 1] ?? 0;
    const y = screenY((p[5] + s) * ROW_H, p[0], rowPx, baseY);
    // Only constants are read here: the row's kind comes from React, so a slot
    // whose row changes from pads to a log still lines up on the next render.
    return {
      opacity: w > 0 ? 1 : 0,
      transform: [{ translateX: (p[o] ?? -999) * sx }, { translateY: y }],
    };
  });
  const roundStyle = useAnimatedStyle(() => {
    const p = poses.value;
    const w = p[o + 1] ?? 0;
    const sink = p[o + 3] ?? 0;
    const dive = p[o + 5] ?? 0;
    const k = (w / PAD_W) * (1 - 0.3 * sink) * (dive >= 1 ? 0.7 : 1);
    return {
      opacity: dive >= 1 ? 0.2 : 1 - 0.55 * sink - 0.25 * dive,
      transform: [
        // a sinking pad and a turtle about to dive both start to wobble
        {
          rotate: `${sink > 0.6 || (dive > 0.5 && dive < 1) ? Math.sin((sink + dive) * 60) * 5 : 0}deg`,
        },
        { scale: k },
      ],
    };
  });
  const bubbleStyle = useAnimatedStyle(() => {
    const dive = poses.value[o + 5] ?? 0;
    return { opacity: dive > 0 && dive < 1 ? 0.5 + 0.5 * Math.sin(dive * 18) : 0 };
  });
  const flyStyle = useAnimatedStyle(() => ({ opacity: (poses.value[o + 2] ?? 0) > 0 ? 1 : 0 }));

  if (!spec) return null;
  const flyAt = kind === KIND.LOG || kind === KIND.ISLAND ? -wide * 0.1 : -round * 0.18;
  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, top: 0 }, place]}>
      {kind === KIND.PAD || kind === KIND.TURTLE ? (
        <Animated.View
          style={[{ position: "absolute", left: -round / 2, top: -round * 0.31 }, roundStyle]}
        >
          {kind === KIND.PAD ? <LilyPad size={round} /> : <Turtle size={round} />}
          {kind === KIND.TURTLE && (
            <Animated.View style={[{ position: "absolute", left: 0, top: 0 }, bubbleStyle]}>
              <Bubbles size={round} />
            </Animated.View>
          )}
        </Animated.View>
      ) : kind === KIND.LOG ? (
        <View style={{ position: "absolute", left: -wide / 2, top: -rowPx * 0.22 }}>
          <Log width={wide} height={rowPx * 0.44} />
        </View>
      ) : (
        <View style={{ position: "absolute", left: -wide / 2, top: -rowPx * 0.4 }}>
          <Island width={wide} height={rowPx * 0.8} />
        </View>
      )}
      {spec.fly >= 0 && (
        <Animated.View
          style={[{ position: "absolute", left: flyAt, top: -round * 0.42 }, flyStyle]}
        >
          <Fly size={round * 0.36} gold={spec.gold} />
        </Animated.View>
      )}
    </Animated.View>
  );
}

function Frog({ poses, sx, rowPx, baseY, mood, hidden }) {
  const size = Math.min(78 * sx, rowPx * 0.95);
  const style = useAnimatedStyle(() => {
    const p = poses.value;
    const hp = p[3] ?? 0;
    const arc = Math.sin(hp * Math.PI);
    const y = screenY(p[2] ?? 0, p[0] ?? 0, rowPx, baseY);
    return {
      opacity: hidden ? 0 : 1,
      transform: [
        { translateX: (p[1] ?? W / 2) * sx - size / 2 },
        { translateY: y - size * 0.82 - arc * rowPx * 0.35 },
        { scaleX: 1 - 0.12 * arc },
        { scaleY: 1 + 0.16 * arc },
      ],
    };
  });
  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, top: 0 }, style]}>
      <Mascot variant="hop" size={size} mood={mood} animated={false} />
    </Animated.View>
  );
}

/** The grassy start bank, scrolling away as Hop crosses. */
function Bank({ poses, rowPx, baseY, width }) {
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: screenY(0, poses.value[0] ?? 0, rowPx, baseY) - rowPx * 0.35 }],
  }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: "absolute",
          left: 0,
          top: 0,
          width,
          height: rowPx * 3,
          backgroundColor: "#7BD88F",
          borderTopLeftRadius: 28,
          borderTopRightRadius: 28,
        },
        style,
      ]}
    >
      <View
        style={{
          height: 10,
          backgroundColor: "#5BC274",
          borderTopLeftRadius: 28,
          borderTopRightRadius: 28,
        }}
      />
    </Animated.View>
  );
}

/** Ripples drift past to show the water moving under the camera. */
function Ripples({ poses, rowPx, baseY, width }) {
  const marks = useMemo(
    () => Array.from({ length: 10 }, (_, i) => ({ x: ((i * 37) % 90) + 5, row: i * 0.9 })),
    [],
  );
  return marks.map((m, i) => (
    <Ripple key={i} {...m} poses={poses} rowPx={rowPx} baseY={baseY} width={width} />
  ));
}

function Ripple({ x, row, poses, rowPx, baseY, width }) {
  const style = useAnimatedStyle(() => {
    const cam = poses.value[0] ?? 0;
    const span = 9 * ROW_H;
    const wy = cam - 2 * ROW_H + ((((row * ROW_H - cam) % span) + span) % span);
    return { transform: [{ translateY: screenY(wy, cam, rowPx, baseY) }] };
  });
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: "absolute",
          left: (x / 100) * width,
          top: 0,
          width: 26,
          height: 6,
          borderRadius: 3,
          backgroundColor: "rgba(255,255,255,0.35)",
        },
        style,
      ]}
    />
  );
}

function StartCard({ onPress }) {
  const pulse = useSharedValue(1);
  useEffect(() => {
    pulse.set(withRepeat(withTiming(1.06, { duration: 650 }), -1, true));
  }, [pulse]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));
  return (
    <Animated.View entering={ZoomIn.duration(320)} style={{ width: "100%", alignItems: "center" }}>
      <View style={cardShadow} className="w-full items-center rounded-3xl bg-white px-5 py-5">
        <Text style={display(36)}>Hop Across</Text>
        <Text className="mt-2 text-center font-body-semi text-sm leading-5 text-ink-soft">
          {`Tap to hop forward. How far can Hop go?\nPads sink, logs race to the bank, and turtles dive when they bubble.\nRest on an island every ${ISLAND_EVERY} rows. Fly +${FLY_POINTS}, golden fly +${GOLD_POINTS}.`}
        </Text>
        <Animated.View style={[{ marginTop: 16 }, style]}>
          <PrimaryButton title="Start" icon="play" onPress={onPress} />
        </Animated.View>
      </View>
    </Animated.View>
  );
}

/** The current mission and how far along it is. */
function MissionPill({ mission }) {
  return (
    <Animated.View key={mission.text} entering={FadeInDown.duration(300)}>
      <View className="flex-row items-center rounded-full bg-white px-3 py-1.5">
        <Text className="font-body-black text-xs text-ink">🎯 {mission.text}</Text>
        <View className="ml-2 rounded-full bg-[#E6F7F4] px-2 py-0.5">
          <Text className="font-body-black text-[11px] text-[#1F8FC9]">
            {mission.done}/{mission.n}
          </Text>
        </View>
      </View>
    </Animated.View>
  );
}

const FRESH_HUD = { rows: 0, flies: 0, score: 0, time: 0, row: 0, mission: null };

export default function HopAcross() {
  const best = useGameStore((s) => s.best[GAME.id]);
  const recordGame = useGameStore((s) => s.recordGame);

  const [phase, setPhase] = useState("ready"); // ready | playing | over
  const [world, setWorld] = useState(() => createHopWorld(HOP_DEFAULTS, 1));
  const [hud, setHud] = useState(() => ({ ...FRESH_HUD, mission: world.mission }));
  const [ending, setEnding] = useState(null);
  const [result, setResult] = useState(null);
  const [area, setArea] = useState(null);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);
  const poses = useSharedValue(world.poses());

  const sx = area ? area.w / W : 1;
  const rowPx = area ? Math.min(ROW_H * sx * 1.05, area.h / 6.2) : 80;
  const baseY = area ? area.h - rowPx * 0.9 : 0;

  // What each row slot is made of: only changes when Hop moves on to a new row.
  const base = Math.max(0, hud.row - 1);
  const specs = useMemo(
    () =>
      Array.from({ length: VIS_ROWS }, (_, s) => (base + s === 0 ? null : world.spec(base + s))),
    [world, base],
  );
  // The frame loop draws from the rows React has actually rendered, so a slot
  // never shows one row's sprite with the next row's pose.
  const drawnBase = useRef(0);
  useEffect(() => {
    drawnBase.current = base;
  }, [base]);

  const showToast = useCallback((text) => {
    clearTimeout(toastTimer.current);
    setToast({ id: Math.random(), text });
    toastTimer.current = setTimeout(() => setToast(null), 1600);
  }, []);
  useEffect(() => () => clearTimeout(toastTimer.current), []);

  const finish = useCallback(
    (w) => {
      setPhase("over");
      setEnding(w.reason);
      const stats = { rows: w.rows, flies: w.flies, missions: w.missionsDone };
      setTimeout(() => {
        const outcome = recordGame(GAME.id, w.score, {
          xp: 10 + w.score,
          records: { hopRows: w.rows, hopMissions: w.missionsDone },
        });
        setResult({ ...outcome, ...stats });
      }, 700);
    },
    [recordGame],
  );

  // Fixed 60 Hz steps; poses pushed to the sprites every frame.
  useEffect(() => {
    if (phase !== "playing") return undefined;
    let raf;
    let last = performance.now();
    let acc = 0;
    let shown = "";
    const tick = (now) => {
      acc += Math.min(100, now - last);
      last = now;
      while (acc >= STEP_MS && !world.over) {
        acc -= STEP_MS;
        for (const e of world.step()) {
          if (e.type === "jump") sfx("jump");
          else if (e.type === "land") {
            sfx("land");
            haptic.tap();
          } else if (e.type === "fly") {
            sfx(e.gold ? "star" : popFor(3));
            haptic.success();
            if (e.gold) showToast(`✨ Golden fly +${GOLD_POINTS}`);
          } else if (e.type === "island") {
            sfx("perfect");
            showToast(`🏝 Island ${e.n} · catch your breath`);
          } else if (e.type === "mission") {
            sfx("powerup");
            haptic.success();
            showToast(`🎯 ${e.text}! +${e.bonus}`);
          } else if (e.type in ENDINGS && e.type !== "time") {
            sfx("wrong");
            haptic.error();
          } else if (e.type === "time") sfx("win");
        }
      }
      poses.set(world.poses(drawnBase.current));
      const m = world.mission;
      const key = `${world.row}|${world.flies}|${world.score}|${m.text}|${m.done}|${Math.floor(world.time)}`;
      if (key !== shown || world.over) {
        shown = key;
        setHud({
          rows: world.rows,
          flies: world.flies,
          score: world.score,
          time: world.time,
          row: world.row,
          mission: m,
        });
      }
      if (world.over) {
        finish(world);
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, world, poses, finish, showToast]);

  const start = () => {
    const w = createHopWorld(HOP_DEFAULTS, (Date.now() % 100000) + 1);
    setWorld(w);
    drawnBase.current = 0;
    poses.set(w.poses(0));
    setHud({ ...FRESH_HUD, mission: w.mission });
    setEnding(null);
    setResult(null);
    setToast(null);
    setPhase("playing");
    sfx("go");
  };

  return (
    <GradientScreen theme={GAME.id} edges={["top", "bottom"]}>
      <GameHeader title={GAME.title} score={hud.score} best={best} />

      <View className="mt-3 flex-row items-center justify-between gap-2 px-5">
        <View className="flex-row gap-2">
          <View className="rounded-full bg-white px-3 py-1.5">
            <Text className="font-body-black text-xs text-ink">🪷 {hud.rows}</Text>
          </View>
          <View className="rounded-full bg-white px-3 py-1.5">
            <Text className="font-body-black text-xs text-ink">🪰 {hud.flies}</Text>
          </View>
        </View>
        {hud.mission && phase !== "ready" && <MissionPill mission={hud.mission} />}
      </View>

      <View
        style={{ flex: 1, margin: 16, marginTop: 12, borderRadius: 28, overflow: "hidden" }}
        onLayout={(e) => setArea({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
        onStartShouldSetResponder={() => phase === "playing"}
        onResponderGrant={() => world.hop()}
        accessibilityRole="button"
        accessibilityLabel="Hop"
      >
        <LinearGradient
          colors={["#2EA8E0", "#46C3E8", "#6FD9EA"]}
          style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
        />
        {area && (
          <>
            <Ripples poses={poses} rowPx={rowPx} baseY={baseY} width={area.w} />
            <Bank poses={poses} rowPx={rowPx} baseY={baseY} width={area.w} />
            {Array.from({ length: VIS_ROWS * MAX_PADS }, (_, slot) => {
              const spec = specs[Math.floor(slot / MAX_PADS)];
              const j = slot % MAX_PADS;
              return (
                <RowItem
                  key={slot}
                  poses={poses}
                  slot={slot}
                  sx={sx}
                  rowPx={rowPx}
                  baseY={baseY}
                  spec={spec && j < spec.count ? spec : null}
                />
              );
            })}
            <Frog
              poses={poses}
              sx={sx}
              rowPx={rowPx}
              baseY={baseY}
              mood={phase === "over" ? "wow" : hud.flies > 0 ? "cheer" : "happy"}
              hidden={ending === "splash" || ending === "sank" || ending === "dived"}
            />
          </>
        )}
        {toast && phase === "playing" && (
          <Animated.View
            key={toast.id}
            entering={FadeInDown.duration(220)}
            exiting={FadeOut.duration(200)}
            pointerEvents="none"
            style={{ position: "absolute", top: 14, alignSelf: "center" }}
          >
            <View style={cardShadow} className="rounded-full bg-white px-4 py-2">
              <Text className="font-body-black text-sm text-ink">{toast.text}</Text>
            </View>
          </Animated.View>
        )}
        {ending && ending !== "time" && (
          <View pointerEvents="none" className="absolute inset-0 items-center justify-center">
            <Animated.View entering={ZoomIn.duration(240)}>
              <View style={cardShadow} className="rounded-full bg-white px-5 py-2.5">
                <Text style={display(30)}>
                  {ending === "swept" ? "🌊 " : "💦 "}
                  {ENDINGS[ending]}
                </Text>
              </View>
            </Animated.View>
          </View>
        )}
        {phase === "ready" && (
          <View className="absolute inset-0 items-center justify-center px-5">
            <StartCard onPress={start} />
          </View>
        )}
        {phase === "playing" && hud.rows === 0 && hud.time < 3 && !toast && (
          <View
            pointerEvents="none"
            className="absolute top-4 self-center rounded-full bg-white px-4 py-2"
          >
            <Text className="font-body-bold text-sm text-ink">👆 Tap anywhere to hop</Text>
          </View>
        )}
      </View>

      {phase === "over" && result && (
        <GameOverModal
          title={ENDINGS[ending] ?? "Round over!"}
          game={GAME}
          score={hud.score}
          best={best}
          result={result}
          onPlayAgain={start}
          extra={
            <Text className="mt-2 text-center font-body-semi text-sm text-ink-mute">
              {result.rows} {result.rows === 1 ? "row" : "rows"} · {result.flies}{" "}
              {result.flies === 1 ? "fly" : "flies"} · {result.missions}{" "}
              {result.missions === 1 ? "mission" : "missions"}
            </Text>
          }
        />
      )}
    </GradientScreen>
  );
}
