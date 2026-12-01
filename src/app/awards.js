import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Text, useWindowDimensions, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

import BuddyPage from "../components/BuddyPage";
import HexBadge from "../components/HexBadge";
import PressableScale from "../components/PressableScale";
import XpBar from "../components/XpBar";
import useAchievements from "../games/useAchievements";
import { useGameStore } from "../store/useGameStore";
import { cardShadow, display, INK } from "../theme";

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
  const cardH = Math.round(col * 0.62 + 74);

  return (
    <BuddyPage title="Trophies" subtitle={`${earned.length} of ${list.length} won`}>
      <Animated.View entering={FadeInDown.duration(320).delay(60)} style={{ marginTop: 16 }}>
        <View style={cardShadow} className="rounded-[28px] bg-white p-4">
          <View className="flex-row items-end">
            <Text style={display(40)}>{earned.length}</Text>
            <Text className="mb-2 ml-1 font-body-bold text-base text-ink-mute">
              / {list.length}
            </Text>
          </View>
          <View className="mt-1">
            <XpBar
              ratio={list.length ? earned.length / list.length : 0}
              colors={["#8BE04E", "#1FBF7A"]}
            />
          </View>
          {closest ? (
            <View className="mt-3 flex-row items-center">
              <HexBadge
                id="next-up"
                emoji={closest.emoji}
                colors={closest.colors}
                locked
                label={closest.label}
                size={44}
              />
              <View className="ml-3 flex-1">
                <Text className="font-body-semi text-xs text-ink-mute">Closest to winning</Text>
                <Text numberOfLines={1} className="font-body-black text-base text-ink">
                  {closest.title}
                </Text>
                <Text numberOfLines={1} className="font-body text-xs text-ink-mute">
                  {closest.desc}
                </Text>
              </View>
            </View>
          ) : (
            <Text className="mt-3 font-body-bold text-sm text-ink">Every trophy won. Amazing!</Text>
          )}
        </View>
      </Animated.View>

      {/* Filter: inline radii so the pills stay round on every platform. */}
      <View
        style={[
          cardShadow,
          {
            marginTop: 16,
            flexDirection: "row",
            padding: 6,
            borderRadius: 999,
            backgroundColor: "#FFFFFF",
          },
        ]}
      >
        {FILTERS.map((f) => {
          const on = f.id === filter;
          return (
            <PressableScale
              key={f.id}
              onPress={() => setFilter(f.id)}
              style={{ flex: 1 }}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
            >
              <View
                style={{
                  alignItems: "center",
                  paddingVertical: 10,
                  borderRadius: 999,
                  backgroundColor: on ? INK : "transparent",
                }}
              >
                <Text
                  className="font-body-bold text-sm"
                  style={{ color: on ? "#FFFFFF" : "#3D3D3D" }}
                >
                  {f.label}
                </Text>
              </View>
            </PressableScale>
          );
        })}
      </View>

      <View
        key={filter}
        style={{ flexDirection: "row", flexWrap: "wrap", gap: GAP, marginTop: 14 }}
      >
        {shown.length === 0 ? (
          <View
            style={[cardShadow, { width: inner }]}
            className="items-center rounded-[24px] bg-white p-6"
          >
            <Text className="font-body-bold text-base text-ink">No trophies here yet</Text>
            <Text className="mt-1 text-center font-body text-sm text-ink-mute">
              Play games to win your first one.
            </Text>
          </View>
        ) : (
          shown.map((a, i) => (
            <Animated.View
              key={a.id}
              entering={FadeInDown.duration(260).delay(Math.min(i, 12) * 30)}
            >
              <View
                style={[cardShadow, { width: col, height: cardH }]}
                className="items-center rounded-[22px] bg-white px-1.5 pt-3"
                accessible
                accessibilityLabel={`${a.title}. ${a.desc}. ${a.done ? "Won" : a.label}`}
              >
                <HexBadge
                  id={`a-${a.id}`}
                  emoji={a.emoji}
                  colors={a.colors}
                  locked={!a.done}
                  label={a.done ? "✓" : a.label}
                  size={col * 0.62}
                />
                <Text
                  numberOfLines={1}
                  className="mt-2 font-body-black text-ink"
                  style={{ fontSize: Math.min(13, (col - 14) / (a.title.length * 0.58)) }}
                >
                  {a.title}
                </Text>
                <Text
                  numberOfLines={2}
                  className="mt-0.5 px-1 text-center font-body text-[11px] leading-[14px] text-ink-mute"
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
