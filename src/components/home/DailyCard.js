import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { Text, View } from "react-native";

import { dailyStreak, mascotOfDay } from "../../games/daily/logic";
import { haptic } from "../../lib/haptics";
import { dayKey } from "../../lib/progress";
import { sfx } from "../../lib/sound";
import { useGameStore } from "../../store/useGameStore";
import { display, FONTS, INK } from "../../theme";
import { PuzzleStreak, useCountdownToMidnight, WeekStrip } from "../daily/DailyBits";
import { MASCOTS } from "../Mascot";
import PressableScale from "../PressableScale";
import PuzzleArt from "../PuzzleArt";
import { stageFor } from "../stage/stages";

const ART = 96;

/** "Next puzzle in …", ticking: its own component so only this line re-renders each second. */
function NextIn() {
  const left = useCountdownToMidnight();
  return (
    <Text style={{ fontFamily: FONTS.semi, fontSize: 13, color: "rgba(255,255,255,0.65)" }}>
      Next puzzle in {left}
    </Text>
  );
}

/**
 * The daily puzzle on Home, apart from today's quests: today's picture, the
 * puzzle's own streak and week, and a button to solve it (or when the next one comes).
 */
export default function DailyCard() {
  const today = dayKey();
  const daily = useGameStore((s) => s.daily);
  const solved = daily[today];
  const streak = dailyStreak(daily, today);
  const variant = mascotOfDay(today);
  const { colors, accent } = stageFor("daily");
  const open = () => {
    haptic.tap();
    sfx("select");
    router.push("/games/daily");
  };

  return (
    <PressableScale
      onPress={open}
      scaleTo={0.98}
      accessibilityRole="button"
      accessibilityLabel={
        solved != null
          ? `Daily puzzle, solved in ${solved} moves. ${streak}-day puzzle streak`
          : `Daily puzzle: help ${MASCOTS[variant]?.name}. ${streak}-day puzzle streak`
      }
    >
      <LinearGradient
        colors={colors.slice(0, 2)}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          borderRadius: 30,
          padding: 16,
          borderWidth: 1,
          borderColor: "rgba(255,216,77,0.25)",
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <View
            style={{
              borderRadius: 20,
              overflow: "hidden",
              borderWidth: 3,
              borderColor: accent,
            }}
          >
            <PuzzleArt variant={variant} size={ART} />
          </View>
          <View style={{ flex: 1, marginLeft: 14 }}>
            <Text
              style={{
                fontFamily: FONTS.black,
                fontSize: 12,
                letterSpacing: 1.4,
                color: accent,
                textTransform: "uppercase",
              }}
            >
              Daily puzzle
            </Text>
            <Text style={[display(24), { color: "#FFFFFF" }]} numberOfLines={1}>
              {solved != null ? "Solved today!" : `Help ${MASCOTS[variant]?.name ?? "a buddy"}!`}
            </Text>
            <View style={{ marginTop: 6 }}>
              <PuzzleStreak streak={streak} />
            </View>
          </View>
        </View>

        <View style={{ marginTop: 14 }}>
          <WeekStrip daily={daily} today={today} />
        </View>

        <View
          style={{
            marginTop: 14,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          {solved != null ? (
            <>
              <View>
                <Text className="font-body-black text-base text-white">{solved} moves</Text>
                <NextIn />
              </View>
              <View
                className="flex-row items-center rounded-full px-4 py-2.5"
                style={{ backgroundColor: "rgba(255,255,255,0.12)" }}
              >
                <Text className="font-body-black text-sm text-white">Practice</Text>
                <Ionicons name="chevron-forward" size={14} color="#FFFFFF" />
              </View>
            </>
          ) : (
            <View
              className="flex-1 flex-row items-center justify-center rounded-full py-3.5"
              style={{ backgroundColor: accent }}
            >
              <Ionicons name="extension-puzzle" size={18} color={INK} />
              <Text className="ml-2 font-body-black text-base text-ink">
                {streak > 0 ? "Solve to keep your streak" : "Solve today's puzzle"}
              </Text>
            </View>
          )}
        </View>
      </LinearGradient>
    </PressableScale>
  );
}
