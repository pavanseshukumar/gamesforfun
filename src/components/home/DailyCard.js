import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Text, View } from "react-native";

import { dailyStreak, mascotOfDay } from "../../games/daily/logic";
import { haptic } from "../../lib/haptics";
import { dayKey } from "../../lib/progress";
import { sfx } from "../../lib/sound";
import { useGameStore } from "../../store/useGameStore";
import { display, FONTS } from "../../theme";
import { PuzzleStreak, useCountdownToMidnight, WeekStrip } from "../daily/DailyBits";
import { BuddyButton, GLASS, GOLD, MUTED } from "../BuddyPage";
import { MASCOTS } from "../Mascot";
import { auraColour } from "../onboarding/BuddyField";
import PressableScale from "../PressableScale";
import PuzzleArt from "../PuzzleArt";

const ART = 96;

/** "Next puzzle in …", ticking: its own component so only this line re-renders each second. */
function NextIn() {
  const left = useCountdownToMidnight();
  return (
    <Text style={{ fontFamily: FONTS.semi, fontSize: 13, color: MUTED }}>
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
  const aura = auraColour(variant); // today's buddy lights the card, as on the puzzle screen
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
      <View style={[GLASS, { borderRadius: 30, padding: 16 }]}>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          {/* Today's picture in a glowing glass frame, like the puzzle screen. */}
          <View
            style={{
              padding: 4,
              borderRadius: 24,
              backgroundColor: "rgba(255,255,255,0.08)",
              borderWidth: 1,
              borderColor: "rgba(255,255,255,0.16)",
              shadowColor: aura,
              shadowOpacity: 0.55,
              shadowRadius: 14,
              shadowOffset: { width: 0, height: 0 },
              elevation: 8,
            }}
          >
            <View style={{ borderRadius: 19, overflow: "hidden" }}>
              <PuzzleArt variant={variant} size={ART} />
            </View>
          </View>
          <View style={{ flex: 1, marginLeft: 14 }}>
            <Text
              style={{
                fontFamily: FONTS.black,
                fontSize: 12,
                letterSpacing: 1.4,
                color: GOLD,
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
                className="flex-row items-center px-4 py-2.5"
                style={[GLASS, { borderRadius: 999 }]}
              >
                <Text className="font-body-black text-sm text-white">Practice</Text>
                <Ionicons name="chevron-forward" size={14} color="#FFFFFF" />
              </View>
            </>
          ) : (
            // The whole card is the button; this pill just shows it, in today's buddy's colours.
            <View
              pointerEvents="none"
              style={{ flex: 1 }}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            >
              <BuddyButton
                buddy={variant}
                title={streak > 0 ? "Solve to keep your streak" : "Solve today's puzzle"}
                icon="extension-puzzle"
              />
            </View>
          )}
        </View>
      </View>
    </PressableScale>
  );
}
