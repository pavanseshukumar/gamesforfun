import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Text, View } from "react-native";
import Svg, { Defs, LinearGradient, Path, Stop } from "react-native-svg";
import Animated, {
  Easing,
  FadeIn,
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
import { Stand } from "../../components/Podium";
import { PARADE_DEFAULTS } from "../../games/parade/levels";
import { createParade, DANCERS, PAD_COLOURS } from "../../games/parade/logic";
import { getGame } from "../../games/registry";
import useChallenge from "../../games/useChallenge";
import { haptic } from "../../lib/haptics";
import { sfx } from "../../lib/sound";
import { useGameStore } from "../../store/useGameStore";
import { display } from "../../theme";

const GAME = getGame("parade");
const METRIC_UNITS = { rounds: "rounds", longest: "steps", score: "pts" };
/** Each pad's note. */
const NOTES = ["pop1", "pop2", "pop3", "pop4", "tick", "star"];
const EASE = Easing.inOut(Easing.cubic);
/** Dance moves: the arm pose changes every step, so repeats still look like dancing. */
const MOVES = ["up", "wave", "hi"];
/** The status line's icon for each moment. */
const STATUS_ICON = {
  watch: "eye",
  play: "hand-left",
  cleared: "sparkles",
  miss: "refresh",
  over: "musical-notes",
};

const snap = (p) => ({
  round: p.round,
  longest: p.longest,
  score: p.score,
  lives: p.lives,
  progress: p.progress,
  length: p.length,
  order: p.order,
  done: p.answer.slice(0, p.progress), // the steps you've got right this round
});

/** A music note that floats up from a dancing buddy. */
function FloatNote({ colour, bottom }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withTiming(1, { duration: 750, easing: Easing.out(Easing.cubic) }));
  }, [t]);
  const style = useAnimatedStyle(() => ({
    opacity: t.value < 0.6 ? 1 : 1 - (t.value - 0.6) / 0.4,
    transform: [{ translateY: -56 * t.value }, { rotate: `${-12 + 24 * t.value}deg` }],
  }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", bottom }, style]}>
      <Ionicons name="musical-note" size={30} color={colour} />
    </Animated.View>
  );
}

/**
 * One buddy on its lit podium. When it dances, a spotlight in its colour falls
 * on it and it hops, leans and strikes a pose; the others wait in the dark.
 */
function Dancer({ pad, cellW, cellH, size, lit, move, dim, party, shake, note, onTap, enabled }) {
  const jump = useSharedValue(0);
  const shakeX = useSharedValue(0);
  useEffect(() => {
    jump.set(withTiming(lit ? 1 : 0, { duration: lit ? 140 : 240, easing: EASE }));
  }, [lit, jump]);
  useEffect(() => {
    if (!shake) return;
    const t = { duration: 50 };
    shakeX.set(
      withSequence(withTiming(-8, t), withTiming(8, t), withTiming(-5, t), withTiming(0, t)),
    );
  }, [shake, shakeX]);
  const lean = move % 2 ? -7 : 7;
  const buddyStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: -size * 0.2 * jump.value },
      { rotate: `${lean * jump.value}deg` },
      { scale: 1 + 0.06 * jump.value },
    ],
  }));
  const beamStyle = useAnimatedStyle(() => ({ opacity: jump.value }));
  const bodyStyle = useAnimatedStyle(() => ({
    opacity: dim ? 0.38 + 0.62 * jump.value : 1,
    transform: [{ translateX: shakeX.value }],
  }));
  const colour = PAD_COLOURS[pad];
  // The podium's rim (Podium.js): centred size * 0.17 above the cell's floor,
  // size * 0.56 wide either side, size * 0.1 tall either side.
  const rimBottom = size * 0.17;
  const rimRx = size * 0.56;
  const rimRy = size * 0.34 * 0.3;
  const beamL = size * 0.75 - rimRx;
  const beamR = size * 0.75 + rimRx;
  const beamH = Math.max(1, cellH - (rimBottom - rimRy));
  const pose = lit ? MOVES[move % MOVES.length] : party ? "up" : "down";
  return (
    <View
      style={{ width: cellW, height: cellH, alignItems: "center", justifyContent: "flex-end" }}
      onStartShouldSetResponder={() => enabled}
      onResponderGrant={() => onTap(pad)}
      accessibilityRole="button"
      accessibilityLabel={`Buddy ${pad + 1}`}
    >
      {/* the spotlight: a column of light as wide as the podium's rim, its
          rounded foot following the rim (see Podium.js for those sizes) */}
      <Animated.View
        pointerEvents="none"
        style={[{ position: "absolute", top: 0, bottom: rimBottom - rimRy }, beamStyle]}
      >
        <Svg width={size * 1.5} height={beamH}>
          <Defs>
            <LinearGradient id={`beam-${pad}`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={colour} stopOpacity="0" />
              <Stop offset="0.5" stopColor={colour} stopOpacity="0.14" />
              <Stop offset="1" stopColor={colour} stopOpacity="0.4" />
            </LinearGradient>
          </Defs>
          <Path
            d={`M ${beamL} 0 L ${beamL} ${beamH - rimRy} A ${rimRx} ${rimRy} 0 0 0 ${beamR} ${beamH - rimRy} L ${beamR} 0 Z`}
            fill={`url(#beam-${pad})`}
          />
        </Svg>
      </Animated.View>
      <Animated.View style={bodyStyle}>
        <Stand size={size} colour={colour} id={`parade-${pad}`}>
          <Animated.View style={[{ transformOrigin: "50% 100%" }, buddyStyle]}>
            <Mascot
              variant={DANCERS[pad]}
              size={size}
              mood={lit || party ? "cheer" : "happy"}
              pose={pose}
              animated={false}
            />
          </Animated.View>
        </Stand>
      </Animated.View>
      {note != null && <FloatNote key={note} colour={colour} bottom={size * 1.25} />}
    </View>
  );
}

/**
 * One slot per step of the dance: lit white as the show counts them out, then
 * filled with each buddy's colour as you get the steps right.
 */
function StepTrack({ length, shown, done, watching }) {
  const dot = length > 9 ? 18 : 24;
  return (
    <View className="mt-3 flex-row flex-wrap justify-center px-6" style={{ gap: 6 }}>
      {Array.from({ length }, (_, i) => {
        const pad = done[i];
        const right = pad != null;
        const counted = watching && i < shown;
        return (
          <View
            key={i}
            style={{
              width: dot,
              height: dot,
              borderRadius: dot / 2,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: right
                ? PAD_COLOURS[pad]
                : counted
                  ? "rgba(255,255,255,0.85)"
                  : "rgba(255,255,255,0.12)",
              borderWidth: right ? 2 : 0,
              borderColor: "rgba(255,255,255,0.85)",
            }}
          >
            {right && <Ionicons name="musical-note" size={dot * 0.55} color="#FFFFFF" />}
          </View>
        );
      })}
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
  const [message, setMessage] = useState({ kind: "watch", text: "" });
  const [shown, setShown] = useState(0); // steps of the show danced so far
  const [move, setMove] = useState(0); // counts dance steps, to vary the moves
  const [notes, setNotes] = useState({}); // pad → note key
  const [party, setParty] = useState(false); // everyone cheers a cleared round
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
    setParty(false);
    setShown(0);
    setMessage({
      kind: "watch",
      text: cfg.reverse ? "Watch… then tap it backwards!" : "Watch the dance…",
    });
    p.show.forEach((pad, k) => {
      later(
        () => {
          setLit(pad);
          setShown(k + 1);
          setMove((m) => m + 1);
          setNotes((n) => ({ ...n, [pad]: Date.now() + k }));
          sfx(NOTES[pad]);
        },
        500 + k * step,
      );
      later(() => setLit(-1), 500 + k * step + step * 0.62);
    });
    later(
      () => {
        setPhase("play");
        setMessage({ kind: "play", text: "Your turn!" });
        haptic.select();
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
    setNotes({});
    setParty(false);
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
    const want = p.answer[p.progress]; // the buddy you should have tapped
    const res = p.tap(pad);
    setHud(snap(p));
    if (res === "good" || res === "round") {
      setLit(pad);
      setMove((m) => m + 1);
      setNotes((n) => ({ ...n, [pad]: Date.now() }));
      later(() => setLit((l) => (l === pad ? -1 : l)), 220);
      sfx(NOTES[pad]);
    }
    if (res === "good") {
      haptic.tap();
    } else if (res === "round") {
      haptic.success();
      setPhase("watch");
      setMessage({ kind: "cleared", text: `Round ${p.round} cleared!` });
      // Everyone cheers, then the longer dance begins.
      later(() => {
        setParty(true);
        sfx("levelup");
      }, 250);
      later(playShow, 1400);
    } else if (res === "miss" || res === "over") {
      sfx("wrong");
      haptic.error();
      setShake({ pad, n: Date.now() });
      setPhase("watch");
      // Show which buddy it was.
      later(() => setLit(want), 350);
      later(() => setLit(-1), 1000);
      if (res === "miss") {
        setMessage({ kind: "miss", text: "Oops! Watch again…" });
        later(playShow, 1600);
      } else {
        setMessage({ kind: "over", text: "The parade stopped!" });
        finish();
      }
    }
  };

  const pads = cfg.pads;
  const cols = pads === 4 ? 2 : 3;
  const rows = Math.ceil(pads / cols);
  const cellW = area ? (area.w - 24) / cols : 0;
  const cellH = area ? Math.min((area.h - 24) / rows, cellW * 1.2) : 0;
  const size = Math.min(cellW / 1.5, cellH * 0.55, 130);
  const order = hud?.order ?? Array.from({ length: pads }, (_, i) => i);

  return (
    <GameStage theme={GAME.id} confirmExit={phase !== "ready"} onExitAsk={onExitAsk}>
      <StageHeader
        title={challenge.level ? `Level ${challenge.n}` : GAME.title}
        value={hud?.score ?? 0}
        best={challenge.level ? challenge.bestLabel : best}
      />

      {phase !== "ready" && hud && (
        <View className="mt-1 items-center">
          <View className="w-full flex-row items-center justify-between px-5">
            <Text className="font-body-bold text-xs text-white/60">
              Round {hud.round + 1} · {hud.length} steps
            </Text>
            <View className="flex-row">
              {Array.from({ length: cfg.lives }, (_, i) => (
                <Ionicons
                  key={i}
                  name="heart"
                  size={16}
                  color={i < hud.lives ? "#FF4D6D" : "rgba(255,255,255,0.18)"}
                  style={{ marginLeft: 2 }}
                />
              ))}
            </View>
          </View>
          <Animated.View key={message.text} entering={FadeIn.duration(220)}>
            <View className="mt-2 flex-row items-center">
              <Ionicons
                name={STATUS_ICON[message.kind]}
                size={22}
                color={message.kind === "play" ? "#FFC266" : "rgba(255,255,255,0.75)"}
              />
              <Text
                style={[
                  display(26),
                  { color: message.kind === "play" ? "#FFC266" : "#FFFFFF", marginLeft: 8 },
                ]}
              >
                {message.text}
              </Text>
            </View>
          </Animated.View>
          <StepTrack
            length={hud.length}
            shown={shown}
            done={hud.done}
            watching={phase === "watch" && message.kind === "watch"}
          />
        </View>
      )}

      <View
        style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
        onLayout={(e) => setArea({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      >
        {phase !== "ready" && area && (
          <View
            style={{
              width: cols * cellW,
              flexDirection: "row",
              flexWrap: "wrap",
              justifyContent: "center",
            }}
          >
            {order.map((pad, slot) => (
              <Animated.View key={pad} entering={ZoomIn.delay(slot * 60).duration(280)}>
                <Dancer
                  pad={pad}
                  cellW={cellW}
                  cellH={cellH}
                  size={size}
                  lit={lit === pad}
                  move={move}
                  dim={phase === "watch" && !party}
                  party={party}
                  shake={shake?.pad === pad ? shake.n : null}
                  note={notes[pad]}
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
