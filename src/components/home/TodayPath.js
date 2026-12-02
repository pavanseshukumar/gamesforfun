import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Text, View } from "react-native";
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";
import Svg, { Defs, Ellipse, LinearGradient, Path, Rect, Stop as GStop } from "react-native-svg";

import { mascotOfDay } from "../../games/daily/logic";
import { BONUS_XP, GOAL_XP, goalPlay, goalProgress, goalsFor } from "../../games/goals";
import { playRouteFor } from "../../games/playRoute";
import { getGame } from "../../games/registry";
import { haptic } from "../../lib/haptics";
import { settle } from "../../lib/motion";
import { dayKey } from "../../lib/progress";
import { sfx } from "../../lib/sound";
import { useGameStore } from "../../store/useGameStore";
import { cardShadow, INK } from "../../theme";
import Mascot, { MASCOTS } from "../Mascot";
import PressableScale from "../PressableScale";

const BADGE = 64;
const STEP = 136; // vertical distance between stops
const TOP = 80; // room above the first stop for the buddy to stand
const GREEN = "#1FB865";
const PINK = "#FF4FA0";
const PUZZLE = "#5B4BE0";
const BUDDY = 66;
const GIFT_W = 92;
const GIFT_H = 80;
const EMPTY = [];
const FONT_CAP = 1.25; // stop text grows with the OS setting, but never past the stop's slot

/** A short name for goals that aren't tied to one game. */
const TYPE_NAMES = {
  rounds: "Play time",
  variety: "Explorer",
  levels: "Level up",
  perfect: "Star hunter",
  daily: "Daily puzzle",
};

/** Ink (or pink, to claim) pill inside a stop card: at least 44 tall for small fingers. */
function Pill({ label, icon, color = INK, onPress, a11y }) {
  return (
    <PressableScale
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={a11y ?? label}
    >
      <View
        className="flex-row items-center justify-center rounded-full px-4"
        style={{ backgroundColor: color, minHeight: 44 }}
      >
        {icon ? <Ionicons name={icon} size={14} color="#fff" style={{ marginRight: 5 }} /> : null}
        <Text maxFontSizeMultiplier={FONT_CAP} className="font-body-black text-[15px] text-white">
          {label}
        </Text>
      </View>
    </PressableScale>
  );
}

/** One stop: a numbered badge on the path and a compact card beside it. */
function Stop({ stop, index, x, y, width, left }) {
  const done = stop.state === "claimed";
  const ready = stop.state === "ready";
  const maxW = Math.min(width * 0.62, 260);
  const side = left ? { left: x + BADGE / 2 + 10 } : { right: width - (x - BADGE / 2 - 10) };
  return (
    <Animated.View
      entering={FadeInDown.duration(380).delay(80 + index * 70)}
      style={{ position: "absolute", left: 0, top: y - BADGE / 2 - 8, width, height: STEP - 10 }}
    >
      <View
        style={[
          {
            position: "absolute",
            top: 8,
            left: x - BADGE / 2,
            width: BADGE,
            height: BADGE,
            borderRadius: BADGE / 2,
            borderWidth: 5,
            borderColor: "#FFFFFF",
            backgroundColor: done ? GREEN : stop.color,
            alignItems: "center",
            justifyContent: "center",
          },
          cardShadow,
        ]}
      >
        {done ? (
          <Ionicons name="checkmark" size={28} color="#fff" />
        ) : stop.icon ? (
          <Ionicons name={stop.icon} size={24} color="#fff" />
        ) : (
          <Text maxFontSizeMultiplier={1} className="font-body-black text-2xl text-white">
            {index + 1}
          </Text>
        )}
      </View>
      <PressableScale
        // Ready to claim: the whole card claims, so a near miss never launches the game.
        onPress={ready ? stop.onClaim : stop.onPlay}
        scaleTo={0.97}
        accessibilityRole="button"
        accessibilityLabel={`${stop.title}. ${stop.meta}${ready ? ". Claim your stars" : ""}`}
        style={{ position: "absolute", top: 0, maxWidth: maxW, ...side }}
      >
        {/* Done goals sit back as glass on the night field; open ones stay bright cards. */}
        <View
          style={[
            done ? null : cardShadow,
            {
              borderRadius: 22,
              backgroundColor: done ? "rgba(255,255,255,0.1)" : "#FFFFFF",
              borderWidth: done ? 1 : 0,
              borderColor: "rgba(255,255,255,0.12)",
            },
          ]}
          className="py-2.5 pl-3.5 pr-2.5"
        >
          <Text
            numberOfLines={1}
            maxFontSizeMultiplier={FONT_CAP}
            className="font-body-black text-[17px] text-ink"
            style={done ? { color: "#FFFFFF" } : null}
          >
            {stop.title}
          </Text>
          <Text
            numberOfLines={1}
            maxFontSizeMultiplier={FONT_CAP}
            className="font-body-semi text-[13px] text-ink-soft"
            style={done ? { color: "rgba(255,255,255,0.7)" } : null}
          >
            {stop.goal}
          </Text>
          <View className="mt-1.5 flex-row items-center" style={{ gap: 8 }}>
            {ready ? (
              <Pill label={`Claim +${GOAL_XP}`} color={PINK} onPress={stop.onClaim} />
            ) : stop.state === "open" ? (
              <Pill label="Play" icon="play" onPress={stop.onPlay} a11y={`Play ${stop.title}`} />
            ) : null}
            <Text
              maxFontSizeMultiplier={FONT_CAP}
              className="mr-1 font-body-bold text-xs text-ink-mute"
              style={done ? { color: "rgba(255,255,255,0.55)" } : null}
            >
              {stop.meta}
            </Text>
          </View>
        </View>
      </PressableScale>
    </Animated.View>
  );
}

/** The bonus at the end of the path, drawn as a shaded gift box; its lid comes off when opened. */
function GiftBox({ opened }) {
  return (
    <Svg width={GIFT_W} height={GIFT_H} viewBox="0 0 92 80">
      <Defs>
        <LinearGradient id="gift-box" x1="0" y1="0" x2="0" y2="1">
          <GStop offset="0" stopColor="#FFD84D" />
          <GStop offset="1" stopColor="#F5A800" />
        </LinearGradient>
        <LinearGradient id="gift-lid" x1="0" y1="0" x2="0" y2="1">
          <GStop offset="0" stopColor="#FFE680" />
          <GStop offset="1" stopColor="#FFC21A" />
        </LinearGradient>
      </Defs>
      {/* box */}
      <Rect x="10" y="34" width="72" height="44" rx="10" fill="url(#gift-box)" />
      <Rect x="40" y="34" width="12" height="44" fill="#FF4FA0" />
      {opened ? (
        <>
          {/* stars spilling out of the open box */}
          <Path
            d="M46 14 L49 22 L57 22 L51 27 L53 35 L46 30 L39 35 L41 27 L35 22 L43 22 Z"
            fill="#FFFFFF"
          />
          <Ellipse cx="25" cy="30" rx="3.5" ry="3.5" fill="#FFFFFF" />
          <Ellipse cx="68" cy="26" rx="3" ry="3" fill="#FFFFFF" />
          {/* lid, lifted and tipped back */}
          <Rect
            x="2"
            y="2"
            width="80"
            height="16"
            rx="7"
            fill="url(#gift-lid)"
            transform="rotate(-14 42 10)"
          />
        </>
      ) : (
        <>
          {/* lid and bow */}
          <Rect x="4" y="22" width="84" height="18" rx="8" fill="url(#gift-lid)" />
          <Rect x="40" y="22" width="12" height="18" fill="#FF4FA0" />
          <Ellipse cx="36" cy="16" rx="11" ry="7" fill="#FF4FA0" transform="rotate(-20 36 16)" />
          <Ellipse cx="56" cy="16" rx="11" ry="7" fill="#FF4FA0" transform="rotate(20 56 16)" />
          <Ellipse cx="46" cy="19" rx="5" ry="5" fill="#E0307F" />
        </>
      )}
      {/* soft sheen */}
      <Rect x="16" y="44" width="16" height="5" rx="2.5" fill="#FFFFFF" opacity="0.35" />
    </Svg>
  );
}

function Gift({ x, y, state, onClaim }) {
  const opened = state === "claimed";
  return (
    <Animated.View
      entering={FadeInDown.duration(380).delay(420)}
      style={{
        position: "absolute",
        left: x - 80,
        top: y - GIFT_H / 2,
        width: 160,
        alignItems: "center",
      }}
    >
      <PressableScale
        onPress={state === "ready" ? onClaim : undefined}
        disabled={state !== "ready"}
        hapticFeedback={state === "ready"}
        accessibilityRole="button"
        accessibilityLabel={
          opened
            ? "Gift opened"
            : state === "ready"
              ? `Open your gift: plus ${BONUS_XP} XP`
              : `Finish all goals to open a ${BONUS_XP} XP gift`
        }
      >
        <GiftBox opened={opened} />
      </PressableScale>
      <View className="mt-1.5">
        {state === "ready" ? (
          <Pill label={`Open +${BONUS_XP} XP`} color={PINK} onPress={onClaim} />
        ) : (
          <View className="rounded-full bg-white px-3.5 py-1.5" style={cardShadow}>
            <Text maxFontSizeMultiplier={FONT_CAP} className="font-body-black text-sm text-ink">
              {opened ? "Gift opened!" : `+${BONUS_XP} XP gift`}
            </Text>
          </View>
        )}
      </View>
    </Animated.View>
  );
}

/**
 * Today's adventure: the day's three goals and the daily puzzle as stops on a
 * dotted path that ends at the bonus gift. The player's own buddy stands on the
 * next unfinished stop, and walks along the path when one is finished.
 */
export default function TodayPath({ width, buddy, outfit }) {
  const day = dayKey();
  const goals = useMemo(() => goalsFor(day), [day]);
  const stats = useGameStore((s) => s.goalStats);
  const claims = useGameStore((s) => s.goalClaims);
  const solved = useGameStore((s) => s.daily[day]);
  const claimGoal = useGameStore((s) => s.claimGoal);
  const [toast, setToast] = useState(null); // { text, y }

  useEffect(() => {
    if (!toast) return undefined;
    const id = setTimeout(() => setToast(null), 1800);
    return () => clearTimeout(id);
  }, [toast]);

  const today = claims?.day === day ? claims : null;
  const claimed = today?.ids ?? EMPTY;

  const play = (route) => {
    haptic.tap();
    sfx("select");
    router.push(playRouteFor(route));
  };

  const pal = mascotOfDay(day);
  const helpPal = `Help ${MASCOTS[pal]?.name ?? "a buddy"}!`;
  const stops = goals.map((g) => {
    const progress = Math.min(goalProgress(g, stats, day), g.target);
    const target = goalPlay(g, stats, day);
    const game = getGame(target.gameId);
    const isPuzzle = target.gameId === "daily";
    const state = claimed.includes(g.id) ? "claimed" : progress >= g.target ? "ready" : "open";
    const named = g.game && game ? game.title : null;
    // "Score 15 in Bounce Buddy" → title "Bounce Buddy", goal "Score 15".
    const goal = named
      ? g.text.replace(` in ${named}`, "").replace(` ${named}`, "").replace(`${named} `, "")
      : g.text;
    const yesNo = g.target === 1;
    const line = isPuzzle ? helpPal : goal;
    return {
      key: g.id,
      title: named ?? TYPE_NAMES[g.type] ?? "Today's goal",
      goal: line,
      meta:
        state === "claimed"
          ? `+${GOAL_XP} XP earned`
          : state === "ready"
            ? "Done!"
            : yesNo
              ? isPuzzle
                ? "Not solved yet"
                : "Not done yet"
              : `${progress} of ${g.target}`,
      color: isPuzzle ? PUZZLE : (game?.colors?.[1] ?? PINK),
      icon: isPuzzle ? "extension-puzzle" : null,
      state,
      onPlay: () => play(target.route),
      claimId: g.id,
    };
  });
  // When one of today's goals already is the daily puzzle, that stop is the puzzle stop.
  const puzzleIsGoal = goals.some((g) => goalPlay(g, stats, day).gameId === "daily");
  if (!puzzleIsGoal)
    stops.push({
      key: "daily",
      title: "Daily puzzle",
      goal: solved != null ? "One new picture a day" : helpPal,
      meta: solved != null ? `Solved in ${solved} moves` : "",
      color: PUZZLE,
      icon: "extension-puzzle",
      state: solved != null ? "claimed" : "open",
      onPlay: () => play("/games/daily"),
    });

  const goalsDone = claimed.length >= goals.length;
  const giftState = today?.bonus ? "claimed" : goalsDone ? "ready" : "locked";

  // Geometry: stops zig-zag down the column, the gift sits centred at the end.
  const points = stops.map((_, i) => ({
    x: i % 2 === 0 ? BADGE / 2 + 6 : width - BADGE / 2 - 6,
    y: TOP + i * STEP,
  }));
  const gift = { x: width / 2, y: TOP + stops.length * STEP - 4 };
  const all = [...points, gift];
  const d = all
    .map((p, i) => {
      if (i === 0) return `M ${p.x} ${p.y}`;
      const a = all[i - 1];
      return `C ${a.x} ${a.y + STEP * 0.6} ${p.x} ${p.y - STEP * 0.6} ${p.x} ${p.y}`;
    })
    .join(" ");
  const height = gift.y + GIFT_H / 2 + 70;

  const claimAt = (id, y) => {
    const res = claimGoal(id);
    if (!res) return;
    haptic.success();
    sfx(res.levelUp ? "levelup" : "star");
    setToast({
      text: res.levelUp ? `+${res.xpGained} XP · Level ${res.levelUp}!` : `+${res.xpGained} XP`,
      y,
    });
  };
  stops.forEach((s, i) => {
    if (s.claimId) s.onClaim = () => claimAt(s.claimId, points[i].y - BADGE / 2 - 54);
  });

  // The buddy walks the same curve the dots trace: `walk` is a position along
  // the list of stops (1.5 = halfway from stop 2 to stop 3), drawn on the cubic.
  const next = stops.findIndex((s) => s.state !== "claimed");
  const target = next === -1 ? all.length - 1 : next;
  const xs = all.map((p) => p.x);
  const ys = all.map((p) => p.y);
  const walk = useSharedValue(target);
  useEffect(() => {
    const distance = Math.abs(walk.get() - target);
    walk.set(settle(target, Math.min(1600, 300 + distance * 650)));
  }, [target, walk]);
  const lift = BADGE / 2 + BUDDY * 1.1 - 12;
  const buddyStyle = useAnimatedStyle(() => {
    const t = Math.max(0, Math.min(xs.length - 1, walk.value));
    const i = Math.min(xs.length - 2, Math.floor(t));
    const f = t - i;
    const u = 1 - f;
    const ax = xs[i];
    const ay = ys[i];
    const bx = xs[i + 1];
    const by = ys[i + 1];
    const c1y = ay + STEP * 0.6;
    const c2y = by - STEP * 0.6;
    const x = u * u * u * ax + 3 * u * u * f * ax + 3 * u * f * f * bx + f * f * f * bx;
    const y = u * u * u * ay + 3 * u * u * f * c1y + 3 * u * f * f * c2y + f * f * f * by;
    return { transform: [{ translateX: x - BUDDY / 2 }, { translateY: y - lift }] };
  });

  return (
    <View style={{ width, height }}>
      <Svg width={width} height={height} style={{ position: "absolute" }}>
        <Path
          d={d}
          stroke="#FFFFFF"
          strokeOpacity={0.85}
          strokeWidth={7}
          strokeDasharray="1 15"
          strokeLinecap="round"
          fill="none"
        />
      </Svg>

      {stops.map((s, i) => (
        <Stop
          key={s.key}
          stop={s}
          index={i}
          x={points[i].x}
          y={points[i].y}
          width={width}
          left={i % 2 === 0}
        />
      ))}
      <Gift
        x={gift.x}
        y={gift.y}
        state={giftState}
        onClaim={() => claimAt("bonus", gift.y - GIFT_H / 2 - 54)}
      />

      {/* The player's buddy, standing on the next stop. */}
      <Animated.View
        pointerEvents="none"
        style={[{ position: "absolute", left: 0, top: 0, zIndex: 5 }, buddyStyle]}
      >
        <Mascot variant={buddy} size={BUDDY} mood="happy" outfit={outfit} />
      </Animated.View>

      {toast ? (
        <Animated.View
          entering={FadeIn.duration(200)}
          exiting={FadeOut.duration(200)}
          pointerEvents="none"
          style={{
            position: "absolute",
            top: Math.max(0, toast.y),
            left: 0,
            right: 0,
            alignItems: "center",
            zIndex: 6,
          }}
          accessibilityLiveRegion="polite"
        >
          <View className="rounded-full bg-[#E7F8EE] px-3.5 py-1.5" style={cardShadow}>
            <Text className="font-body-black text-base text-[#137A42]">{toast.text}</Text>
          </View>
        </Animated.View>
      ) : null}
    </View>
  );
}
