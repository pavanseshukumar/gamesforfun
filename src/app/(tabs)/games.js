import { Ionicons } from "@expo/vector-icons";
import { useCallback, useMemo } from "react";
import { ScrollView, Text, useWindowDimensions, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

import { BuddyScreen, GLASS, GOLD } from "../../components/BuddyPage";
import Shelf from "../../components/games/Shelf";
import Spotlight from "../../components/games/Spotlight";
import { progressFor, recentlyPlayed, spotlightFor } from "../../games/library";
import { ARCADE } from "../../games/registry";
import { dayKey } from "../../lib/progress";
import { useGameStore } from "../../store/useGameStore";
import { display, FONTS } from "../../theme";
import useScrollTopOnFocus from "../../lib/useScrollTopOnFocus";

const KICKER = {
  fontFamily: FONTS.black,
  fontSize: 12,
  letterSpacing: 1.4,
  textTransform: "uppercase",
};

// Each category shelf gets its own medallion and card shape, so the page has rhythm.
const SHELVES = [
  { id: "action", title: "Action", icon: "flash", color: "#FF9A4D", shape: "tall" },
  { id: "puzzle", title: "Puzzles", icon: "extension-puzzle", color: "#5CC8FF", shape: "wide" },
  { id: "brain", title: "Brain games", icon: "bulb", color: "#B89BFF", shape: "tall" },
];

/** The game library: today's spotlight, then games on themed shelves. */
export default function Games() {
  const { width } = useWindowDimensions();
  const scroller = useScrollTopOnFocus(); // back at the top on every visit
  // Text is always white on the night shell; not reading the buddy here means a
  // buddy change (Dress up) does not re-render the whole library behind it.
  const tone = "#FFFFFF";
  const best = useGameStore((s) => s.best);
  const plays = useGameStore((s) => s.plays);
  const levels = useGameStore((s) => s.levels);
  const lastPlayed = useGameStore((s) => s.lastPlayed);

  const state = useMemo(
    () => ({ best, plays, levels, lastPlayed }),
    [best, plays, levels, lastPlayed],
  );
  const progressOf = useCallback((g) => progressFor(g, state), [state]);
  const picks = useMemo(() => spotlightFor(ARCADE, state, dayKey()), [state]);
  const recent = useMemo(() => recentlyPlayed(ARCADE, state), [state]);

  const totals = useMemo(
    () =>
      ARCADE.reduce(
        (t, g) => {
          const p = progressFor(g, state);
          return { stars: t.stars + p.stars, max: t.max + p.maxStars };
        },
        { stars: 0, max: 0 },
      ),
    [state],
  );

  return (
    <BuddyScreen>
      <ScrollView
        ref={scroller}
        contentContainerStyle={{ paddingBottom: 150 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Classes go on plain Views: NativeWind doesn't style Reanimated views. */}
        <Animated.View entering={FadeInDown.duration(400)}>
          <View className="flex-row items-end justify-between px-5 pt-3">
            <View>
              <Text style={[KICKER, { color: GOLD }]}>The library · {ARCADE.length} games</Text>
              <Text style={[display(44), { color: tone }]} accessibilityRole="header">
                Games
              </Text>
            </View>
            <View
              style={{ ...GLASS, borderRadius: 999, borderColor: "rgba(255,216,77,0.3)" }}
              className="mb-2 flex-row items-center px-3.5 py-2"
              accessibilityLabel={`${totals.stars} of ${totals.max} stars collected`}
            >
              <Ionicons name="star" size={16} color="#FFD84D" />
              <Text className="ml-1.5 font-body-black text-sm text-white">
                {totals.stars}
                <Text className="font-body-bold" style={{ color: "rgba(255,255,255,0.55)" }}>
                  {" "}
                  / {totals.max}
                </Text>
              </Text>
            </View>
          </View>
        </Animated.View>

        <Animated.View entering={FadeInDown.duration(450).delay(80)} style={{ marginTop: 14 }}>
          <Text
            style={[KICKER, { color: "rgba(255,255,255,0.5)", marginLeft: 24, marginBottom: 2 }]}
          >
            Today’s picks
          </Text>
          <Spotlight picks={picks} progressOf={progressOf} screenWidth={width} />
        </Animated.View>

        {recent.length >= 2 && (
          <Animated.View entering={FadeInDown.duration(400).delay(160)}>
            <Shelf
              title="Jump back in"
              icon="time"
              color="#FFFFFF"
              tone={tone}
              games={recent}
              progressOf={progressOf}
              shape="mini"
            />
          </Animated.View>
        )}

        {SHELVES.map((s, i) => (
          <Animated.View key={s.id} entering={FadeInDown.duration(400).delay(220 + i * 70)}>
            <Shelf
              title={s.title}
              icon={s.icon}
              color={s.color}
              tone={tone}
              games={ARCADE.filter((g) => g.category === s.id)}
              progressOf={progressOf}
              shape={s.shape}
              showNew={recent.length > 0}
            />
          </Animated.View>
        ))}
      </ScrollView>
    </BuddyScreen>
  );
}
