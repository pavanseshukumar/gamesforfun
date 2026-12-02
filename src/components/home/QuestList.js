import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Text, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import Svg, {
  Defs,
  Ellipse,
  LinearGradient as SvgGradient,
  Path,
  Rect,
  Stop,
} from "react-native-svg";

import { INK } from "../../theme";
import { GLASS, GOLD, MUTED } from "../BuddyPage";
import GameArt from "../games/GameArt";
import PressableScale from "../PressableScale";
import { stageFor } from "../stage/stages";

const ICON = 54;
const GREEN = "#3DDC84";
const FONT_CAP = 1.25; // text grows with the OS setting, but never past the row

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
function Action({ state, accent, label = "Claim" }) {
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
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: accent,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Ionicons name="play" size={18} color={INK} style={{ marginLeft: 2 }} />
    </View>
  );
}

/** A glass row: icon, title, goal and progress, then the action. Done rows sit back. */
function Row({ icon, title, goal, meta, ratio, state, accent, onPress, label, a11y, index }) {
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
            borderColor: state === "ready" ? "rgba(255,216,77,0.4)" : GLASS.borderColor,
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
          <Action state={state} accent={accent} label={label} />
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

/** Today's quests as glass rows, ending with the bonus gift. */
export default function QuestList({ quests, gift }) {
  return (
    <View style={{ gap: 10 }}>
      {quests.map((q, i) => {
        const accent = q.game ? stageFor(q.game.id).accent : stageFor("daily").accent;
        const showBar = q.state === "open" && q.target > 1;
        return (
          <Row
            key={q.key}
            index={i}
            icon={<QuestIcon quest={q} />}
            title={q.title}
            goal={q.goal}
            meta={q.meta}
            ratio={showBar ? q.progress / q.target : null}
            state={q.state}
            accent={accent}
            label="Claim"
            onPress={q.state === "ready" ? q.onClaim : q.state === "open" ? q.onPlay : null}
            a11y={`${q.title}. ${q.goal}. ${q.meta}`}
          />
        );
      })}
      <Row
        index={quests.length}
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
        goal={
          gift.state === "claimed"
            ? "Opened! See you tomorrow"
            : gift.state === "ready"
              ? "Every goal done. Open it!"
              : "Finish every goal to open it"
        }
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
  );
}
