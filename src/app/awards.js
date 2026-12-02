import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Text, useWindowDimensions, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

import BuddyPage, { Glass, GOLD, Kicker, MUTED, Segmented } from "../components/BuddyPage";
import HexBadge from "../components/HexBadge";
import { Stand } from "../components/Podium";
import XpBar from "../components/XpBar";
import useAchievements from "../games/useAchievements";
import { useGameStore } from "../store/useGameStore";
import { display, FONTS } from "../theme";

const FILTERS = [
  { id: "all", label: "All" },
  { id: "won", label: "Won" },
  { id: "next", label: "To win" },
];

/** Trophies: how many are won, which is closest, and every trophy as a badge. */
export default function Awards() {
  const { width } = useWindowDimensions();
  const { list, earned } = useAchievements();
  const markAwardsSeen = useGameStore((s) => s.markAwardsSeen);
  const earnedIds = earned.map((a) => a.id).join(",");
  const [filter, setFilter] = useState("all");

  // Opening this screen clears the new-trophy badge on Home's buddy button.
  useFocusEffect(
    useCallback(() => {
      markAwardsSeen(earnedIds ? earnedIds.split(",") : []);
    }, [earnedIds, markAwardsSeen]),
  );

  const locked = list.filter((a) => !a.done).sort((a, b) => b.ratio - a.ratio);
  const closest = locked[0];
  // The hero shows the hardest-won trophy (later in the list are the harder ones).
  const star = earned[earned.length - 1];
  const shown =
    filter === "won"
      ? list.filter((a) => a.done)
      : filter === "next"
        ? locked
        : [...list].sort((a, b) => b.done - a.done || b.ratio - a.ratio);

  const inner = Math.min(width, 520) - 40;
  const GAP = 10;
  const col = Math.floor((inner - GAP * 2) / 3);
  const cardH = Math.round(col * 0.62 + 94);

  return (
    <BuddyPage
      auraTop="16%"
      hero={
        // Open on the night like the result and level screens: the case's best
        // trophy on a gold podium, a kicker, the count and a gold bar.
        <Animated.View entering={FadeInDown.duration(380)} style={{ alignItems: "center" }}>
          <Stand size={96} colour={GOLD} id="trophies">
            <HexBadge
              id="hero"
              emoji={star ? star.emoji : "🏆"}
              colors={star ? star.colors : ["#FFE27A", "#FFB21F"]}
              locked={!star}
              dark
              size={96}
            />
          </Stand>
          <Text
            style={{
              marginTop: 6,
              fontFamily: FONTS.black,
              fontSize: 12,
              letterSpacing: 1.4,
              textTransform: "uppercase",
              color: GOLD,
            }}
          >
            Trophy case
          </Text>
          <Text style={[display(40), { color: "#FFFFFF" }]} accessibilityRole="header">
            {earned.length} of {list.length} won
          </Text>
          <View className="mt-3 self-stretch">
            <XpBar
              ratio={list.length ? earned.length / list.length : 0}
              colors={["#FFE27A", "#FFB21F"]}
              track="rgba(255,255,255,0.1)"
            />
          </View>
        </Animated.View>
      }
    >
      <Animated.View entering={FadeInDown.duration(320).delay(80)} style={{ marginTop: 22 }}>
        {closest ? (
          <Glass>
            <Kicker style={{ marginLeft: 0, color: GOLD }}>Closest to winning</Kicker>
            <View className="flex-row items-center">
              <HexBadge
                id="next-up"
                emoji={closest.emoji}
                colors={closest.colors}
                locked
                dark
                label={closest.label}
                size={52}
              />
              <View className="ml-3 flex-1">
                <Text numberOfLines={1} className="font-body-black text-lg text-white">
                  {closest.title}
                </Text>
                <Text numberOfLines={2} className="font-body text-xs" style={{ color: MUTED }}>
                  {closest.desc}
                </Text>
                <View
                  className="mt-2 h-1.5 overflow-hidden rounded-full"
                  style={{ backgroundColor: "rgba(255,255,255,0.12)" }}
                >
                  <View
                    style={{
                      width: `${Math.round(closest.ratio * 100)}%`,
                      height: "100%",
                      borderRadius: 99,
                      backgroundColor: GOLD,
                    }}
                  />
                </View>
              </View>
            </View>
          </Glass>
        ) : (
          <Glass style={{ alignItems: "center" }}>
            <Text className="font-body-bold text-base text-white">Every trophy won. Amazing!</Text>
          </Glass>
        )}
      </Animated.View>

      <View style={{ marginTop: 18 }}>
        <Segmented options={FILTERS} value={filter} onChange={setFilter} />
      </View>

      <View
        key={filter}
        style={{ flexDirection: "row", flexWrap: "wrap", gap: GAP, marginTop: 14 }}
      >
        {shown.length === 0 ? (
          <Glass style={{ width: inner, alignItems: "center", padding: 24 }} radius={24}>
            <Text className="font-body-bold text-base text-white">No trophies here yet</Text>
            <Text className="mt-1 text-center font-body text-sm" style={{ color: MUTED }}>
              Play games to win your first one.
            </Text>
          </Glass>
        ) : (
          shown.map((a, i) => (
            <Animated.View
              key={a.id}
              entering={FadeInDown.duration(260).delay(Math.min(i, 12) * 30)}
            >
              <View
                style={{
                  width: col,
                  height: cardH,
                  borderRadius: 22,
                  alignItems: "center",
                  paddingHorizontal: 6,
                  paddingTop: 12,
                  borderWidth: 1,
                  // Won ones are tinted gold, like a perfect level; the rest fade back.
                  backgroundColor: a.done ? "rgba(255,216,77,0.09)" : "rgba(255,255,255,0.04)",
                  borderColor: a.done ? "rgba(255,216,77,0.45)" : "rgba(255,255,255,0.06)",
                }}
                accessible
                accessibilityLabel={`${a.title}. ${a.desc}. ${a.done ? "Won" : a.label}`}
              >
                <HexBadge
                  id={`a-${a.id}`}
                  emoji={a.emoji}
                  colors={a.colors}
                  locked={!a.done}
                  dark
                  label={a.done ? "✓" : a.label}
                  size={col * 0.62}
                />
                <Text
                  numberOfLines={1}
                  className="mt-2.5 font-body-black"
                  style={{
                    color: a.done ? "#FFFFFF" : "rgba(255,255,255,0.75)",
                    fontSize: Math.min(13, (col - 14) / (a.title.length * 0.58)),
                  }}
                >
                  {a.title}
                </Text>
                <Text
                  numberOfLines={2}
                  className="mt-0.5 px-1 text-center font-body text-[11px] leading-[14px]"
                  style={{ color: "rgba(255,255,255,0.5)" }}
                >
                  {a.desc}
                </Text>
              </View>
            </Animated.View>
          ))
        )}
      </View>
    </BuddyPage>
  );
}
