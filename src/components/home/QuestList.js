import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import Svg, {
  Defs,
  Ellipse,
  LinearGradient as SvgGradient,
  Path,
  Rect,
  Stop,
} from "react-native-svg";

import { settle } from "../../lib/motion";
import { INK } from "../../theme";
import { GLASS, GOLD, MUTED } from "../BuddyPage";
import GameArt from "../games/GameArt";
import Mascot from "../Mascot";
import PressableScale from "../PressableScale";
import { stageFor } from "../stage/stages";

const ICON = 54;
const GREEN = "#3DDC84";
const FONT_CAP = 1.25; // text grows with the OS setting, but never past the row
const TRAIL = 58; // the trail's column, left of the cards
const NODE = 30;
const BUDDY = 42;
const BEND = 15; // how far the trail swings between nodes

/** The round picture at a quest's start: the game's own art, or the puzzle on its stage. */
function QuestIcon({ quest }) {
  if (quest.game) {
    return <GameArt game={quest.game} width={ICON} height={ICON} radius={ICON / 2} />;
  }
  const { colors, accent } = stageFor("daily");
  return (
    <LinearGradient
      colors={colors.slice(0, 2)}
      style={{
        width: ICON,
        height: ICON,
        borderRadius: ICON / 2,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Ionicons name={quest.icon ?? "star"} size={24} color={accent} />
    </LinearGradient>
  );
}

/** The trailing control: play in the game's accent, a gold claim pill, or a done tick. */
function Action({ state, accent, light, label = "Claim" }) {
  if (state === "claimed") {
    return (
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: 20,
          backgroundColor: `${GREEN}2E`,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Ionicons name="checkmark" size={22} color={GREEN} />
      </View>
    );
  }
  if (state === "ready") {
    return (
      <View
        style={{
          minHeight: 40,
          borderRadius: 20,
          paddingHorizontal: 14,
          backgroundColor: GOLD,
          flexDirection: "row",
          alignItems: "center",
        }}
      >
        <Ionicons name="sparkles" size={14} color={INK} />
        <Text maxFontSizeMultiplier={FONT_CAP} className="ml-1 font-body-black text-sm text-ink">
          {label}
        </Text>
      </View>
    );
  }
  if (state === "locked") {
    return (
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: 20,
          backgroundColor: "rgba(255,255,255,0.08)",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Ionicons name="lock-closed" size={16} color="rgba(255,255,255,0.5)" />
      </View>
    );
  }
  return (
    <View
      style={{
        borderRadius: 22,
        shadowColor: accent,
        shadowOpacity: 0.5,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 3 },
        elevation: 6,
      }}
    >
      <LinearGradient
        colors={[light ?? accent, accent]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          width: 44,
          height: 44,
          borderRadius: 22,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Ionicons name="play" size={18} color={INK} style={{ marginLeft: 2 }} />
      </LinearGradient>
    </View>
  );
}

/** A glass row: icon, title, goal and progress, then the action. Done rows sit back. */
function Row({
  icon,
  title,
  goal,
  meta,
  ratio,
  state,
  accent,
  light,
  onPress,
  label,
  a11y,
  index,
  current, // the buddy's next stop: brighter, ringed in its colour
  glow,
}) {
  const done = state === "claimed";
  return (
    <Animated.View entering={FadeInDown.duration(320).delay(120 + index * 60)}>
      <PressableScale
        onPress={onPress}
        disabled={!onPress}
        scaleTo={0.98}
        accessibilityRole="button"
        accessibilityLabel={a11y}
      >
        <View
          style={{
            ...GLASS,
            borderRadius: 24,
            padding: 10,
            paddingRight: 12,
            flexDirection: "row",
            alignItems: "center",
            opacity: done ? 0.62 : 1,
            borderColor:
              state === "ready" ? "rgba(255,216,77,0.4)" : current ? glow : GLASS.borderColor,
            borderWidth: current ? 1.5 : 1,
            backgroundColor: current ? "rgba(255,255,255,0.11)" : GLASS.backgroundColor,
            shadowColor: glow,
            shadowOpacity: current ? 0.45 : 0,
            shadowRadius: 14,
            shadowOffset: { width: 0, height: 0 },
          }}
        >
          {icon}
          <View style={{ flex: 1, marginHorizontal: 12 }}>
            <Text
              numberOfLines={1}
              maxFontSizeMultiplier={FONT_CAP}
              className="font-body-black text-base text-white"
            >
              {title}
            </Text>
            <Text
              numberOfLines={1}
              maxFontSizeMultiplier={FONT_CAP}
              className="font-body-semi text-[13px]"
              style={{ color: MUTED }}
            >
              {goal}
            </Text>
            {ratio != null ? (
              <View className="mt-1.5 flex-row items-center">
                <View
                  style={{
                    flex: 1,
                    maxWidth: 110,
                    height: 5,
                    borderRadius: 3,
                    overflow: "hidden",
                    backgroundColor: "rgba(255,255,255,0.12)",
                  }}
                >
                  <View
                    style={{
                      width: `${Math.round(ratio * 100)}%`,
                      height: "100%",
                      backgroundColor: accent,
                    }}
                  />
                </View>
                <Text
                  maxFontSizeMultiplier={FONT_CAP}
                  className="ml-2 font-body-bold text-[11px]"
                  style={{ color: "rgba(255,255,255,0.5)" }}
                >
                  {meta}
                </Text>
              </View>
            ) : (
              <Text
                maxFontSizeMultiplier={FONT_CAP}
                className="mt-0.5 font-body-bold text-[11px]"
                style={{ color: state === "ready" ? GOLD : "rgba(255,255,255,0.5)" }}
              >
                {meta}
              </Text>
            )}
          </View>
          <Action state={state} accent={accent} light={light} label={label} />
        </View>
      </PressableScale>
    </Animated.View>
  );
}

/** The bonus gift, drawn as a shaded box; the lid comes off once it's opened. */
function GiftBox({ opened, size = ICON }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 92 92">
      <Defs>
        <SvgGradient id="q-gift-box" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FFD84D" />
          <Stop offset="1" stopColor="#F5A800" />
        </SvgGradient>
        <SvgGradient id="q-gift-lid" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FFE680" />
          <Stop offset="1" stopColor="#FFC21A" />
        </SvgGradient>
      </Defs>
      <Rect x="12" y="44" width="68" height="42" rx="10" fill="url(#q-gift-box)" />
      <Rect x="40" y="44" width="12" height="42" fill="#FF4FA0" />
      {opened ? (
        <>
          <Path
            d="M46 20 L49 28 L57 28 L51 33 L53 41 L46 36 L39 41 L41 33 L35 28 L43 28 Z"
            fill="#FFFFFF"
          />
          <Rect
            x="4"
            y="10"
            width="80"
            height="16"
            rx="7"
            fill="url(#q-gift-lid)"
            transform="rotate(-14 44 18)"
          />
        </>
      ) : (
        <>
          <Rect x="6" y="32" width="80" height="18" rx="8" fill="url(#q-gift-lid)" />
          <Rect x="40" y="32" width="12" height="18" fill="#FF4FA0" />
          <Ellipse cx="36" cy="26" rx="11" ry="7" fill="#FF4FA0" transform="rotate(-20 36 26)" />
          <Ellipse cx="56" cy="26" rx="11" ry="7" fill="#FF4FA0" transform="rotate(20 56 26)" />
          <Ellipse cx="46" cy="29" rx="5" ry="5" fill="#E0307F" />
        </>
      )}
    </Svg>
  );
}

/** A stop on the trail: the quest's number, a gold sparkle to claim, or a tick once done. */
function Node({ state, index, accent, gift }) {
  const done = state === "claimed";
  const ready = state === "ready";
  const fill = done ? GREEN : ready ? GOLD : "#1B1840";
  return (
    <View
      style={{
        width: NODE,
        height: NODE,
        borderRadius: NODE / 2,
        backgroundColor: fill,
        borderWidth: done || ready ? 0 : 2,
        borderColor: gift ? "rgba(255,216,77,0.6)" : accent,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {done ? (
        <Ionicons name="checkmark" size={18} color={INK} />
      ) : ready ? (
        <Ionicons name={gift ? "gift" : "sparkles"} size={15} color={INK} />
      ) : gift ? (
        <Ionicons name="gift" size={14} color={GOLD} />
      ) : (
        <Text maxFontSizeMultiplier={1} className="font-body-black text-[13px] text-white">
          {index + 1}
        </Text>
      )}
    </View>
  );
}

/**
 * Today's quests as a trail: a dotted path winds down through a node for each
 * quest to the bonus gift, with the cards beside it. The player's buddy stands
 * on the next unfinished node and walks the path when one is finished.
 */
export default function QuestList({ quests, gift, buddy, outfit, glow = "#FFFFFF" }) {
  const count = quests.length + 1;
  // Each row's centre, measured: the trail runs through them.
  const [ys, setYs] = useState(() => Array(count).fill(null));
  const [height, setHeight] = useState(0);
  const measured = ys.length === count && ys.every((y) => y != null);
  const onRow = (i) => (e) => {
    const { y, height: h } = e.nativeEvent.layout;
    const c = Math.round(y + h / 2);
    setYs((prev) => {
      if (prev[i] === c && prev.length === count) return prev;
      const next = Array.from({ length: count }, (_, k) => prev[k] ?? null);
      next[i] = c;
      return next;
    });
  };

  // Where the buddy stands: the first quest not done yet, or the gift.
  const next = quests.findIndex((q) => q.state !== "claimed");
  const target = next === -1 ? quests.length : next;
  const walk = useSharedValue(target);
  useEffect(() => {
    const distance = Math.abs(walk.get() - target);
    walk.set(settle(target, Math.min(1600, 300 + distance * 650)));
  }, [target, walk]);

  const cx = TRAIL / 2;
  const pts = measured ? ys : [];
  // One curve per gap between stops; the stretch already walked is drawn gold.
  const segment = (i) => {
    const a = pts[i - 1];
    const y = pts[i];
    const b = i % 2 ? BEND : -BEND;
    const h = (y - a) * 0.5;
    return `M ${cx} ${a} C ${cx + b} ${a + h} ${cx + b} ${y - h} ${cx} ${y}`;
  };
  const walked = pts.map((_, i) => (i > 0 && i <= target ? segment(i) : "")).join(" ");
  const ahead = pts.map((_, i) => (i > target ? segment(i) : "")).join(" ");
  // The buddy follows the same curves (cubic Bézier per segment).
  const buddyStyle = useAnimatedStyle(() => {
    if (pts.length < 2) return { opacity: 0 };
    const t = Math.max(0, Math.min(pts.length - 1, walk.value));
    const i = Math.min(pts.length - 2, Math.floor(t));
    const f = t - i;
    const u = 1 - f;
    const ay = pts[i];
    const by = pts[i + 1];
    const b = (i + 1) % 2 ? BEND : -BEND;
    const h = (by - ay) * 0.5;
    const x = u * u * u * cx + 3 * u * u * f * (cx + b) + 3 * u * f * f * (cx + b) + f * f * f * cx;
    const y = u * u * u * ay + 3 * u * u * f * (ay + h) + 3 * u * f * f * (by - h) + f * f * f * by;
    return {
      opacity: 1,
      transform: [{ translateX: x - BUDDY / 2 }, { translateY: y - NODE / 2 - BUDDY * 1.1 + 6 }],
    };
  });

  const giftGoal =
    gift.state === "claimed"
      ? "Opened! See you tomorrow"
      : gift.state === "ready"
        ? "Every goal done. Open it!"
        : "Finish every goal to open it";

  return (
    <View onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
      {measured && height > 0 ? (
        <Svg
          width={TRAIL}
          height={height}
          style={{ position: "absolute", left: 0, top: 0 }}
          pointerEvents="none"
        >
          {walked.trim() ? (
            <Path
              d={walked}
              stroke={GOLD}
              strokeOpacity={0.9}
              strokeWidth={5}
              strokeDasharray="1 11"
              strokeLinecap="round"
              fill="none"
            />
          ) : null}
          <Path
            d={ahead}
            stroke="#FFFFFF"
            strokeOpacity={0.45}
            strokeWidth={5}
            strokeDasharray="1 11"
            strokeLinecap="round"
            fill="none"
          />
        </Svg>
      ) : null}

      <View style={{ gap: 14 }}>
        {quests.map((q, i) => {
          const { accent, light } = stageFor(q.game ? q.game.id : "daily");
          const showBar = q.state === "open" && q.target > 1;
          return (
            <View
              key={q.key}
              onLayout={onRow(i)}
              style={{ flexDirection: "row", alignItems: "center" }}
            >
              <View style={{ width: TRAIL, alignItems: "center" }}>
                <Node state={q.state} index={i} accent={accent} />
              </View>
              <View style={{ flex: 1 }}>
                <Row
                  index={i}
                  current={i === target && q.state !== "claimed"}
                  glow={glow}
                  icon={<QuestIcon quest={q} />}
                  title={q.title}
                  goal={q.goal}
                  meta={q.meta}
                  ratio={showBar ? q.progress / q.target : null}
                  state={q.state}
                  accent={accent}
                  light={light}
                  label="Claim"
                  onPress={q.state === "ready" ? q.onClaim : q.state === "open" ? q.onPlay : null}
                  a11y={`${q.title}. ${q.goal}. ${q.meta}`}
                />
              </View>
            </View>
          );
        })}
        <View
          onLayout={onRow(quests.length)}
          style={{ flexDirection: "row", alignItems: "center" }}
        >
          <View style={{ width: TRAIL, alignItems: "center" }}>
            <Node state={gift.state} index={quests.length} accent={GOLD} gift />
          </View>
          <View style={{ flex: 1 }}>
            <Row
              index={quests.length}
              current={target === quests.length && gift.state === "ready"}
              glow={glow}
              icon={
                <View
                  style={{
                    width: ICON,
                    height: ICON,
                    borderRadius: ICON / 2,
                    backgroundColor: "rgba(255,216,77,0.14)",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <GiftBox opened={gift.state === "claimed"} size={ICON * 0.78} />
                </View>
              }
              title="Bonus gift"
              goal={giftGoal}
              meta={gift.state === "claimed" ? `+${gift.xp} XP earned` : `+${gift.xp} XP`}
              state={gift.state}
              accent={GOLD}
              label="Open"
              onPress={gift.state === "ready" ? gift.onClaim : null}
              a11y={
                gift.state === "ready"
                  ? `Open your gift: plus ${gift.xp} XP`
                  : gift.state === "claimed"
                    ? "Gift opened"
                    : `Finish every goal to open a ${gift.xp} XP gift`
              }
            />
          </View>
        </View>
      </View>

      {/* The player's buddy, standing on the next stop of the trail. */}
      <Animated.View
        pointerEvents="none"
        style={[{ position: "absolute", left: 0, top: 0, zIndex: 5 }, buddyStyle]}
      >
        <Mascot variant={buddy} size={BUDDY} mood="happy" outfit={outfit} />
      </Animated.View>
    </View>
  );
}
