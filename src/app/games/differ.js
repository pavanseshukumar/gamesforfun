import { useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Text, View } from "react-native";
import Animated, {
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  ZoomIn,
} from "react-native-reanimated";

import { PrimaryButton } from "../../components/Buttons";
import { ChallengeGoal, ChallengeResult, LevelsButton } from "../../components/Challenge";
import GameHeader from "../../components/GameHeader";
import GameOverModal from "../../components/GameOverModal";
import GradientScreen from "../../components/GradientScreen";
import Mascot from "../../components/Mascot";
import { DIFFER_DEFAULTS } from "../../games/differ/levels";
import { CLEAR_SECONDS, diffPoints, hitDiff, makePair } from "../../games/differ/logic";
import { getGame } from "../../games/registry";
import useChallenge from "../../games/useChallenge";
import { haptic } from "../../lib/haptics";
import { createRng } from "../../lib/random";
import { popFor, sfx } from "../../lib/sound";
import { useGameStore } from "../../store/useGameStore";
import { cardShadow, display } from "../../theme";

const GAME = getGame("differ");
const METRIC_UNITS = { found: "found", scenes: "scenes", score: "pts" };
const HINT_AFTER = 15; // seconds without a find before a faint hint ring
const now = () => Date.now();
const secondsSince = (t) => (now() - t) / 1000;

/** A ring around a found difference (or a faint pulsing hint). */
function Ring({ x, y, r, hint }) {
  const p = useSharedValue(hint ? 0 : 1);
  useEffect(() => {
    if (hint) p.set(withRepeat(withTiming(1, { duration: 700 }), -1, true));
  }, [hint, p]);
  const style = useAnimatedStyle(() => ({ opacity: hint ? 0.25 + 0.45 * p.value : 1 }));
  return (
    <Animated.View
      pointerEvents="none"
      entering={hint ? undefined : ZoomIn.duration(220)}
      style={[
        {
          position: "absolute",
          left: x - r,
          top: y - r,
          width: r * 2,
          height: r * 2,
          borderRadius: r,
          borderWidth: hint ? 3 : 4,
          borderColor: hint ? "#FFFFFF" : "#1FB865",
          backgroundColor: hint ? "transparent" : "rgba(31,184,101,0.12)",
        },
        style,
      ]}
    />
  );
}

/** One of the two scenes. Taps land on the scene itself (buddies ignore touches). */
function Scene({ buddies, W, H, label, onTap, rings, miss, hint }) {
  return (
    <View
      style={[cardShadow, { width: W, height: H, borderRadius: 22, overflow: "hidden" }]}
      onStartShouldSetResponder={() => true}
      onResponderGrant={(e) => onTap(e.nativeEvent.locationX / W, e.nativeEvent.locationY / H)}
      accessibilityRole="button"
      accessibilityLabel={`${label} scene`}
    >
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: "#FFF8EC",
        }}
      />
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: H * 0.28,
          backgroundColor: "#E9F6DA",
        }}
      />
      {buddies.map((b, i) =>
        b.gone ? null : (
          <View
            key={i}
            pointerEvents="none"
            style={{
              position: "absolute",
              left: b.x * W - (b.size * W) / 2,
              top: b.y * H - b.size * W * 0.55,
            }}
          >
            <Mascot
              variant={b.variant}
              size={b.size * W}
              mood={b.mood}
              outfit={b.hat ? { hat: b.hat } : null}
              animated={false}
            />
          </View>
        ),
      )}
      {rings.map((d) => (
        <Ring key={d.k} x={d.x * W} y={d.y * H} r={d.r * W} />
      ))}
      {hint && <Ring x={hint.x * W} y={hint.y * H} r={hint.r * W * 1.2} hint />}
      {miss && (
        <Animated.View
          key={miss.n}
          pointerEvents="none"
          entering={ZoomIn.duration(150)}
          exiting={FadeOut.duration(200)}
          style={{ position: "absolute", left: miss.x * W - 14, top: miss.y * H - 18 }}
        >
          <Text style={[display(28), { color: "#F0453A" }]}>✕</Text>
        </Animated.View>
      )}
      <View
        pointerEvents="none"
        className="absolute left-2 top-2 rounded-full bg-white/80 px-2 py-0.5"
      >
        <Text className="font-body-black text-[10px] text-ink-soft">{label}</Text>
      </View>
    </View>
  );
}

function StartCard({ onPress, challenge }) {
  const pulse = useSharedValue(1);
  useEffect(() => {
    pulse.set(withRepeat(withTiming(1.06, { duration: 650 }), -1, true));
  }, [pulse]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));
  return (
    <View className="items-center px-6">
      <Animated.View entering={ZoomIn.duration(320)}>
        <View className="flex-row items-end">
          <Mascot variant="rex" size={90} mood="happy" outfit={{ hat: "cap" }} />
          <Text style={[display(30), { marginHorizontal: 6, marginBottom: 30 }]}>≠</Text>
          <Mascot variant="rex" size={90} mood="cheer" outfit={{ hat: "crown" }} />
        </View>
      </Animated.View>
      <Text style={[display(40), { marginTop: 6 }]}>Spot it!</Text>
      {challenge.level ? (
        <ChallengeGoal level={challenge.level} n={challenge.n} />
      ) : (
        <Text className="mt-2 text-center font-body-semi text-sm leading-5 text-ink-soft">
          The two scenes are nearly the same. Tap every{"\n"}difference: a new hat, a swapped buddy,
          {"\n"}someone missing or a different face.{"\n"}Each cleared scene gives +{CLEAR_SECONDS}{" "}
          s.
        </Text>
      )}
      <Animated.View entering={FadeIn.delay(200)}>
        <Animated.View style={[{ marginTop: 16 }, style]}>
          <PrimaryButton title="Start" icon="eye" onPress={onPress} />
        </Animated.View>
      </Animated.View>
      {!challenge.level && (
        <LevelsButton
          gameId={GAME.id}
          count={challenge.count}
          onPress={challenge.openLevels}
          style={{ marginTop: 10 }}
        />
      )}
    </View>
  );
}

// Remount per level so every level starts from a clean slate.
export default function DifferScreen() {
  const { level } = useLocalSearchParams();
  return <Differ key={level ?? "endless"} />;
}

function Differ() {
  const best = useGameStore((s) => s.best[GAME.id]);
  const recordGame = useGameStore((s) => s.recordGame);
  const challenge = useChallenge(GAME.id);
  const levelConfig = challenge.level?.config;
  const cfg = useMemo(() => ({ ...DIFFER_DEFAULTS, ...(levelConfig ?? {}) }), [levelConfig]);

  const [phase, setPhase] = useState("ready"); // ready | playing | over
  const [pair, setPair] = useState(null);
  const [found, setFound] = useState([]); // indexes into pair.diffs
  const [miss, setMiss] = useState(null); // { scene, x, y, n }
  const [hint, setHint] = useState(false);
  const [hud, setHud] = useState({ found: 0, scenes: 0, score: 0, streak: 0 });
  const [timeLeft, setTimeLeft] = useState(cfg.duration);
  const [area, setArea] = useState(null);
  const [result, setResult] = useState(null);

  const rand = useRef(null);
  const endAt = useRef(0);
  const lastFind = useRef(0);
  const stats = useRef({ found: 0, scenes: 0, score: 0, streak: 0 });
  const round = useRef(0);
  const busy = useRef(false);

  const deal = useCallback(() => {
    setPair({ ...makePair(round.current, rand.current, cfg), n: round.current });
    round.current += 1;
    setFound([]);
    setHint(false);
    lastFind.current = now();
    busy.current = false;
  }, [cfg]);

  const finish = useCallback(() => {
    setPhase("over");
    const s = stats.current;
    setTimeout(() => {
      if (challenge.level) {
        const res = challenge.complete({ found: s.found, scenes: s.scenes, score: s.score }, {});
        setResult({ ...res, challenge: true });
        return;
      }
      const outcome = recordGame(GAME.id, s.score, { xp: 10 + Math.floor(s.score / 8) });
      setResult({ ...outcome, ...s });
    }, 400);
  }, [challenge, recordGame]);

  useEffect(() => {
    if (phase !== "playing") return undefined;
    const id = setInterval(() => {
      const left = Math.max(0, (endAt.current - now()) / 1000);
      setTimeLeft(left);
      if (secondsSince(lastFind.current) > HINT_AFTER) setHint(true);
      if (left <= 0) {
        clearInterval(id);
        sfx("win");
        finish();
      }
    }, 150);
    return () => clearInterval(id);
  }, [phase, finish]);

  const start = () => {
    rand.current = createRng(now() % 1000003);
    stats.current = { found: 0, scenes: 0, score: 0, streak: 0 };
    round.current = 0;
    setHud({ ...stats.current });
    setResult(null);
    endAt.current = now() + cfg.duration * 1000;
    setTimeLeft(cfg.duration);
    setPhase("playing");
    sfx("go");
    deal();
  };

  // Each scene gets half the space, keeping a sensible shape.
  const sceneW = area ? Math.min(area.w - 32, 460) : 0;
  const sceneH = area ? Math.min((area.h - 14) / 2, sceneW * 0.72) : 0;

  const tap = (scene, x, y) => {
    if (phase !== "playing" || !pair || busy.current) return;
    const k = hitDiff(pair.diffs, found, x, y, sceneH / sceneW);
    const s = stats.current;
    if (k < 0) {
      s.streak = 0;
      setHud({ ...s });
      setMiss({ scene, x, y, n: now() });
      endAt.current -= cfg.penalty * 1000;
      haptic.error();
      sfx("wrong");
      return;
    }
    const pts = diffPoints(secondsSince(lastFind.current), s.streak);
    lastFind.current = now();
    s.found += 1;
    s.score += pts;
    s.streak += 1;
    const nextFound = [...found, k];
    setFound(nextFound);
    setHint(false);
    haptic.success();
    sfx(popFor(Math.min(4, 1 + Math.floor(s.streak / 4))));
    if (nextFound.length === pair.diffs.length) {
      busy.current = true;
      s.scenes += 1;
      endAt.current += CLEAR_SECONDS * 1000;
      sfx("star");
      setTimeout(deal, 900);
    }
    setHud({ ...s });
  };

  const rings = pair ? found.map((k) => ({ ...pair.diffs[k], k })) : [];
  const hintDiff = hint && pair ? pair.diffs.find((_, k) => !found.includes(k)) : null;
  const ratio = Math.max(0, Math.min(1, timeLeft / cfg.duration));

  return (
    <GradientScreen theme={GAME.id} edges={["top", "bottom"]}>
      <GameHeader
        title={challenge.level ? `Level ${challenge.n}` : "Spot It"}
        score={hud.score}
        best={challenge.level ? challenge.bestLabel : best}
      />

      <View className="mt-3 px-5">
        <View className="flex-row items-center justify-between">
          <Text className="font-body-black text-sm text-ink">⏱ {Math.ceil(timeLeft)}s</Text>
          {pair && phase !== "ready" && (
            <View className="flex-row items-center gap-2">
              {hud.streak >= 4 && (
                <Text className="font-body-black text-xs text-[#E8742F]">🔥 {hud.streak}</Text>
              )}
              <View className="rounded-full bg-ink px-3 py-1">
                <Text className="font-body-black text-xs text-white">
                  {found.length}/{pair.diffs.length} found
                </Text>
              </View>
            </View>
          )}
        </View>
        <View className="mt-2 h-2.5 overflow-hidden rounded-full bg-white/70">
          <View
            style={{
              width: `${ratio * 100}%`,
              height: "100%",
              borderRadius: 99,
              backgroundColor: ratio < 0.2 ? "#F0453A" : GAME.accent,
            }}
          />
        </View>
      </View>

      <View
        style={{
          flex: 1,
          marginTop: 12,
          marginBottom: 12,
          alignItems: "center",
          justifyContent: "center",
          gap: 14,
        }}
        onLayout={(e) => setArea({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      >
        {phase === "ready" && <StartCard onPress={start} challenge={challenge} />}
        {phase !== "ready" && pair && area && (
          <>
            <Animated.View key={`a${pair.n}`} entering={FadeIn.duration(250)}>
              <Scene
                buddies={pair.base}
                W={sceneW}
                H={sceneH}
                label="Scene A"
                onTap={(x, y) => tap("a", x, y)}
                rings={rings}
                miss={miss?.scene === "a" ? miss : null}
                hint={hintDiff}
              />
            </Animated.View>
            <Animated.View key={`b${pair.n}`} entering={FadeIn.duration(250).delay(80)}>
              <Scene
                buddies={pair.changed}
                W={sceneW}
                H={sceneH}
                label="Scene B"
                onTap={(x, y) => tap("b", x, y)}
                rings={rings}
                miss={miss?.scene === "b" ? miss : null}
                hint={hintDiff}
              />
            </Animated.View>
          </>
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
          title="Time's up!"
          game={GAME}
          score={hud.score}
          best={best}
          result={result}
          mood="success"
          onPlayAgain={start}
          extra={
            <Text className="mt-2 font-body-semi text-sm text-ink-mute">
              {result.found} differences · {result.scenes} scenes cleared
            </Text>
          }
        />
      )}
    </GradientScreen>
  );
}
