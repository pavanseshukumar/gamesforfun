import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Text, useWindowDimensions, View } from "react-native";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";

import BuddyPage, { Section, useBuddyTone } from "../components/BuddyPage";
import { PrimaryButton } from "../components/Buttons";
import Mascot from "../components/Mascot";
import PressableScale from "../components/PressableScale";
import XpBar from "../components/XpBar";
import { playRoute } from "../games/playRoute";
import { GAMES, mascotFor } from "../games/registry";
import useAchievements from "../games/useAchievements";
import useOutfit from "../games/useOutfit";
import { fitSize } from "../lib/fitText";
import { levelInfo, rankFor } from "../lib/progress";
import { useGameStore } from "../store/useGameStore";
import { cardShadow, display, INK } from "../theme";

/** Small white tile: an icon, a big number and what it counts. */
function StatTile({ icon, color, value, label }) {
  return (
    <View
      style={[cardShadow, { flex: 1 }]}
      className="items-center rounded-[22px] bg-white px-2 py-3.5"
      accessible
      accessibilityLabel={`${value} ${label}`}
    >
      <Ionicons name={icon} size={22} color={color} />
      <Text className="mt-1 font-body-black text-2xl text-ink">{value}</Text>
      <Text numberOfLines={1} className="font-body-semi text-xs text-ink-mute">
        {label}
      </Text>
    </View>
  );
}

/** Big tappable tile for a place the player can go from Profile. */
function ShortcutTile({ icon, color, title, detail, badge, onPress }) {
  return (
    <PressableScale
      onPress={onPress}
      scaleTo={0.97}
      style={{ flex: 1 }}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${detail}`}
    >
      <View style={cardShadow} className="rounded-[24px] bg-white p-4">
        <View
          className="h-12 w-12 items-center justify-center rounded-2xl"
          style={{ backgroundColor: `${color}22` }}
        >
          <Ionicons name={icon} size={24} color={color} />
          {badge ? (
            <View
              className="absolute -right-1.5 -top-1.5 h-6 min-w-6 items-center justify-center rounded-full px-1"
              style={{ backgroundColor: INK, borderWidth: 2, borderColor: "#FFFFFF" }}
            >
              <Text className="font-body-black text-[11px] text-white">{badge}</Text>
            </View>
          ) : null}
        </View>
        <Text className="mt-3 font-body-black text-lg text-ink">{title}</Text>
        <Text numberOfLines={1} className="font-body text-xs text-ink-mute">
          {detail}
        </Text>
      </View>
    </PressableScale>
  );
}

/** Profile: the player's buddy, their level and stats, and the way to Trophies and Settings. */
export default function Profile() {
  const { width } = useWindowDimensions();
  const { buddy, tone } = useBuddyTone();
  const name = useGameStore((s) => s.name);
  const xp = useGameStore((s) => s.xp);
  const plays = useGameStore((s) => s.plays);
  const best = useGameStore((s) => s.best);
  const streak = useGameStore((s) => s.streak);
  const bestStreak = useGameStore((s) => s.bestStreak);
  const { list, earned, unseen } = useAchievements();
  const { outfit } = useOutfit();

  const lv = levelInfo(xp);
  const rank = rankFor(lv.level);
  const totalPlays = Object.values(plays).reduce((a, b) => a + b, 0);
  const shown = name || "Player";
  // The games they play most, with their best score.
  const favourites = GAMES.filter((g) => (plays[g.id] ?? 0) > 0)
    .sort((a, b) => (plays[b.id] ?? 0) - (plays[a.id] ?? 0))
    .slice(0, 5);

  return (
    <BuddyPage
      hero={
        <Animated.View entering={FadeIn.duration(350)} style={{ alignItems: "center" }}>
          <PressableScale
            onPress={() => router.navigate("/dress-up")}
            accessibilityRole="button"
            accessibilityLabel="Dress up your buddy"
          >
            <Mascot
              variant={buddy}
              size={Math.min(190, width * 0.46)}
              mood="cool"
              outfit={outfit}
            />
          </PressableScale>
          <Text
            numberOfLines={1}
            style={[display(fitSize(shown, width - 60, 52)), { color: tone, marginTop: 6 }]}
            accessibilityRole="header"
          >
            {shown}
          </Text>
          <View
            className="mt-1 flex-row items-center rounded-full bg-white px-3.5 py-1.5"
            style={cardShadow}
          >
            <Ionicons name="ribbon" size={14} color="#E0A100" />
            <Text className="ml-1.5 font-body-black text-sm text-ink">
              Level {lv.level} · {rank.name}
            </Text>
          </View>
          <View style={{ marginTop: 14, alignSelf: "stretch" }}>
            <PrimaryButton
              title="Dress up"
              icon="shirt"
              onPress={() => router.navigate("/dress-up")}
              inverse={tone !== INK}
            />
          </View>
        </Animated.View>
      }
    >
      <Animated.View entering={FadeInDown.duration(320).delay(80)} style={{ marginTop: 18 }}>
        <View style={cardShadow} className="rounded-[28px] bg-white p-4">
          <View className="flex-row items-end justify-between">
            <Text style={display(28)}>Level {lv.level}</Text>
            <Text className="mb-1 font-body-bold text-sm text-ink-mute">
              {xp.toLocaleString()} XP
            </Text>
          </View>
          <View className="mt-2">
            <XpBar ratio={lv.into / lv.needed} colors={["#FFB347", "#FF6FB1"]} />
          </View>
          <Text className="mt-2 font-body-semi text-xs text-ink-mute">
            {lv.toNext} XP to level {lv.level + 1}
          </Text>
        </View>
      </Animated.View>

      <Animated.View
        entering={FadeInDown.duration(320).delay(140)}
        style={{ marginTop: 12, flexDirection: "row", gap: 10 }}
      >
        <StatTile
          icon="flame"
          color="#FF7A1A"
          value={streak}
          label={bestStreak > streak ? `day streak · best ${bestStreak}` : "day streak"}
        />
        <StatTile icon="game-controller" color="#2F6FF0" value={totalPlays} label="games played" />
        <StatTile icon="trophy" color="#1FB865" value={earned.length} label="trophies" />
      </Animated.View>

      <Animated.View
        entering={FadeInDown.duration(320).delay(200)}
        style={{ marginTop: 12, flexDirection: "row", gap: 10 }}
      >
        <ShortcutTile
          icon="trophy"
          color="#1FB865"
          title="Trophies"
          detail={unseen ? `${unseen} new!` : `${earned.length} of ${list.length} won`}
          badge={unseen}
          onPress={() => router.push("/awards")}
        />
        <ShortcutTile
          icon="settings-sharp"
          color="#8A5CFF"
          title="Settings"
          detail="Sound and account"
          onPress={() => router.push("/settings")}
        />
      </Animated.View>

      <Section title="My best games" delay={260} padded={false}>
        {favourites.length === 0 ? (
          <View className="items-center px-5 py-6">
            <Text className="text-center font-body-bold text-base text-ink">No records yet</Text>
            <Text className="mt-1 text-center font-body text-sm text-ink-mute">
              Play any game and your best scores show up here.
            </Text>
            <View style={{ marginTop: 14, alignSelf: "stretch" }}>
              <PrimaryButton
                title="Find a game"
                icon="game-controller"
                onPress={() => router.navigate("/games")}
              />
            </View>
          </View>
        ) : (
          favourites.map((g, i) => (
            <PressableScale
              key={g.id}
              onPress={() => router.push(playRoute(g))}
              scaleTo={0.98}
              accessibilityRole="button"
              accessibilityLabel={`${g.title}. Best ${best[g.id] ?? "none"}. Play`}
            >
              <View
                className="flex-row items-center px-4 py-3"
                style={
                  i === favourites.length - 1
                    ? null
                    : { borderBottomWidth: 1, borderBottomColor: "#F1EEF6" }
                }
              >
                <View
                  className="h-12 w-12 items-center justify-center overflow-hidden rounded-2xl"
                  style={{ backgroundColor: g.colors[0] }}
                >
                  <View style={{ marginTop: 10 }}>
                    <Mascot variant={mascotFor(g)} size={44} animated={false} />
                  </View>
                </View>
                <View className="ml-3 flex-1">
                  <Text numberOfLines={1} className="font-body-black text-base text-ink">
                    {g.title}
                  </Text>
                  <Text className="font-body text-xs text-ink-mute">
                    Played {plays[g.id] ?? 0} {plays[g.id] === 1 ? "time" : "times"}
                  </Text>
                </View>
                <Text className="font-body-black text-xl text-ink">{best[g.id] ?? "–"}</Text>
                <Text className="ml-1 mt-1 font-body-semi text-xs text-ink-mute">
                  {best[g.id] != null ? g.unit : ""}
                </Text>
              </View>
            </PressableScale>
          ))
        )}
      </Section>
    </BuddyPage>
  );
}
