import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Text, useWindowDimensions, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

import BuddyPage, { Glass, GLASS_LINE, GOLD, MUTED, Segmented } from "../components/BuddyPage";
import HexBadge from "../components/HexBadge";
import XpBar from "../components/XpBar";
import useAchievements from "../games/useAchievements";
import { useGameStore } from "../store/useGameStore";
import { display } from "../theme";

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
    <BuddyPage title="Trophies" subtitle={`${earned.length} of ${list.length} won`} auraTop="8%">
      <Animated.View entering={FadeInDown.duration(320).delay(60)} style={{ marginTop: 18 }}>
        <Glass style={{ borderColor: "rgba(255,216,77,0.22)" }}>
          <View className="flex-row items-center">
            <View
              style={{
                width: 54,
                height: 54,
                borderRadius: 18,
                backgroundColor: "rgba(255,216,77,0.16)",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons name="trophy" size={28} color={GOLD} />
            </View>
            <View className="ml-3 flex-1 flex-row items-end">
              <Text style={[display(40), { color: "#FFFFFF" }]}>{earned.length}</Text>
              <Text className="mb-2 ml-1 font-body-bold text-base" style={{ color: MUTED }}>
                / {list.length} won
              </Text>
            </View>
          </View>
          <View className="mt-2">
            <XpBar
              ratio={list.length ? earned.length / list.length : 0}
              colors={["#FFE27A", "#FFB21F"]}
              track="rgba(255,255,255,0.1)"
            />
          </View>
          {closest ? (
            <View
              className="mt-4 flex-row items-center pt-4"
              style={{ borderTopWidth: 1, borderTopColor: GLASS_LINE }}
            >
              <HexBadge
                id="next-up"
                emoji={closest.emoji}
                colors={closest.colors}
                locked
                dark
                label={closest.label}
                size={46}
              />
              <View className="ml-3 flex-1">
                <Text className="font-body-bold text-xs" style={{ color: GOLD }}>
                  Closest to winning
                </Text>
                <Text numberOfLines={1} className="font-body-black text-base text-white">
                  {closest.title}
                </Text>
                <Text numberOfLines={1} className="font-body text-xs" style={{ color: MUTED }}>
                  {closest.desc}
                </Text>
              </View>
            </View>
          ) : (
            <Text className="mt-3 font-body-bold text-sm text-white">
              Every trophy won. Amazing!
            </Text>
          )}
        </Glass>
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
                  backgroundColor: a.done ? "rgba(255,255,255,0.1)" : "rgba(255,255,255,0.04)",
                  borderColor: a.done ? "rgba(255,216,77,0.28)" : "rgba(255,255,255,0.07)",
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
