import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { Text, useWindowDimensions, View } from "react-native";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";

import BuddyPage, {
  BuddyButton,
  Glass,
  GLASS,
  GLASS_LINE,
  GOLD,
  IconChip,
  Kicker,
  MUTED,
  Section,
  useBuddyTone,
} from "../components/BuddyPage";
import Mascot from "../components/Mascot";
import PressableScale from "../components/PressableScale";
import { STAGES } from "../components/stage/stages";
import XpBar from "../components/XpBar";
import { playRoute } from "../games/playRoute";
import { GAMES, mascotFor } from "../games/registry";
import useAchievements from "../games/useAchievements";
import useOutfit from "../games/useOutfit";
import { fitSize } from "../lib/fitText";
import { levelInfo, rankFor } from "../lib/progress";
import { useGameStore } from "../store/useGameStore";
import { display } from "../theme";

/** Glass tile: an icon chip, a big number and what it counts. */
function StatTile({ icon, color, value, label }) {
  return (
    <Glass
      style={{ flex: 1, alignItems: "center", paddingVertical: 14, paddingHorizontal: 6 }}
      radius={22}
      padded={false}
    >
      <View accessible accessibilityLabel={`${value} ${label}`} style={{ alignItems: "center" }}>
        <IconChip icon={icon} color={color} size={36} />
        <Text className="mt-1.5 font-body-black text-2xl text-white">{value}</Text>
        <Text numberOfLines={1} className="font-body-semi text-xs" style={{ color: MUTED }}>
          {label}
        </Text>
      </View>
    </Glass>
  );
}

/** Big glass tile for a place the player can go from Profile. */
function ShortcutTile({ icon, color, title, detail, badge, onPress }) {
  return (
    <PressableScale
      onPress={onPress}
      scaleTo={0.97}
      style={{ flex: 1 }}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${detail}`}
    >
      <Glass radius={24}>
        <View className="flex-row items-start justify-between">
          <View>
            <IconChip icon={icon} color={color} size={46} />
            {badge ? (
              <View
                className="absolute -right-1.5 -top-1.5 h-6 min-w-6 items-center justify-center rounded-full px-1"
                style={{ backgroundColor: GOLD, borderWidth: 2, borderColor: "#1B1840" }}
              >
                <Text className="font-body-black text-[11px] text-ink">{badge}</Text>
              </View>
            ) : null}
          </View>
          <Ionicons name="arrow-forward" size={18} color="rgba(255,255,255,0.35)" />
        </View>
        <Text className="mt-3 font-body-black text-lg text-white">{title}</Text>
        <Text numberOfLines={1} className="font-body text-xs" style={{ color: MUTED }}>
          {detail}
        </Text>
      </Glass>
    </PressableScale>
  );
}

/** Profile: the player's buddy, their level and stats, and the way to Trophies and Settings. */
export default function Profile() {
  const { width } = useWindowDimensions();
  const { buddy, aura } = useBuddyTone();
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
  const buddySize = Math.min(180, width * 0.44);
  const ring = buddySize * 1.12;
  // The games they play most, with their best score.
  const favourites = GAMES.filter((g) => (plays[g.id] ?? 0) > 0)
    .sort((a, b) => (plays[b.id] ?? 0) - (plays[a.id] ?? 0))
    .slice(0, 5);

  return (
    <BuddyPage
      auraTop="17%"
      hero={
        <Animated.View entering={FadeIn.duration(350)} style={{ alignItems: "center" }}>
          {/* The buddy inside a soft ring of its own colour. */}
          <PressableScale
            onPress={() => router.navigate("/dress-up")}
            accessibilityRole="button"
            accessibilityLabel="Dress up your buddy"
          >
            <View
              style={{ width: ring, height: ring, alignItems: "center", justifyContent: "center" }}
            >
              <View
                style={{
                  position: "absolute",
                  width: ring,
                  height: ring,
                  borderRadius: ring / 2,
                  backgroundColor: aura,
                  opacity: 0.14,
                }}
              />
              <View
                style={{
                  position: "absolute",
                  width: ring,
                  height: ring,
                  borderRadius: ring / 2,
                  borderWidth: 1.5,
                  borderColor: aura,
                  opacity: 0.45,
                }}
              />
              <Mascot variant={buddy} size={buddySize} mood="cool" outfit={outfit} />
            </View>
          </PressableScale>
          <Text
            numberOfLines={1}
            style={[display(fitSize(shown, width - 60, 50)), { color: "#FFFFFF", marginTop: 8 }]}
            accessibilityRole="header"
          >
            {shown}
          </Text>
          <View
            className="mt-1 flex-row items-center rounded-full px-3.5 py-1.5"
            style={{ ...GLASS, borderColor: "rgba(255,216,77,0.3)" }}
          >
            <Ionicons name="ribbon" size={14} color={GOLD} />
            <Text className="ml-1.5 font-body-black text-sm text-white">
              Level {lv.level} · {rank.name}
            </Text>
          </View>
          <BuddyButton
            title="Dress up"
            icon="shirt"
            onPress={() => router.navigate("/dress-up")}
            style={{ marginTop: 18, alignSelf: "stretch" }}
          />
        </Animated.View>
      }
    >
      <Animated.View entering={FadeInDown.duration(320).delay(80)} style={{ marginTop: 22 }}>
        <Glass>
          <View className="flex-row items-end justify-between">
            <View>
              <Text className="font-body-bold text-xs" style={{ color: MUTED }}>
                Next level
              </Text>
              <Text style={[display(28), { color: "#FFFFFF" }]}>Level {lv.level + 1}</Text>
            </View>
            <View className="mb-1 flex-row items-center">
              <Ionicons name="sparkles" size={14} color={GOLD} />
              <Text className="ml-1 font-body-black text-sm text-white">
                {xp.toLocaleString()} XP
              </Text>
            </View>
          </View>
          <View className="mt-2">
            <XpBar
              ratio={lv.into / lv.needed}
              colors={["#FFE27A", "#FFB21F"]}
              track="rgba(255,255,255,0.1)"
            />
          </View>
          <Text className="mt-2 font-body-semi text-xs" style={{ color: MUTED }}>
            {lv.toNext} XP to go
          </Text>
        </Glass>
      </Animated.View>

      <Animated.View
        entering={FadeInDown.duration(320).delay(140)}
        style={{ marginTop: 12, flexDirection: "row", gap: 10 }}
      >
        <StatTile
          icon="flame"
          color="#FF9A4D"
          value={streak}
          label={bestStreak > streak ? `streak · best ${bestStreak}` : "day streak"}
        />
        <StatTile icon="game-controller" color="#7AA6FF" value={totalPlays} label="games played" />
        <StatTile icon="trophy" color={GOLD} value={earned.length} label="trophies" />
      </Animated.View>

      <Animated.View entering={FadeInDown.duration(320).delay(200)} style={{ marginTop: 24 }}>
        <Kicker>More</Kicker>
        <View style={{ flexDirection: "row", gap: 10 }}>
          <ShortcutTile
            icon="trophy"
            color={GOLD}
            title="Trophies"
            detail={unseen ? `${unseen} new!` : `${earned.length} of ${list.length} won`}
            badge={unseen}
            onPress={() => router.push("/awards")}
          />
          <ShortcutTile
            icon="settings-sharp"
            color="#B89BFF"
            title="Settings"
            detail="Sound and account"
            onPress={() => router.push("/settings")}
          />
        </View>
      </Animated.View>

      <Section title="My best games" delay={260} padded={false}>
        {favourites.length === 0 ? (
          <View className="items-center px-5 py-6">
            <Text className="text-center font-body-bold text-base text-white">No records yet</Text>
            <Text className="mt-1 text-center font-body text-sm" style={{ color: MUTED }}>
              Play any game and your best scores show up here.
            </Text>
            <BuddyButton
              title="Find a game"
              icon="game-controller"
              onPress={() => router.navigate("/games")}
              style={{ marginTop: 14, alignSelf: "stretch" }}
            />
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
                    : { borderBottomWidth: 1, borderBottomColor: GLASS_LINE }
                }
              >
                <LinearGradient
                  colors={STAGES[g.id]?.colors?.slice(0, 2) ?? g.colors}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 16,
                    overflow: "hidden",
                    alignItems: "center",
                    justifyContent: "center",
                    borderWidth: 1,
                    borderColor: "rgba(255,255,255,0.14)",
                  }}
                >
                  <View style={{ marginTop: 10 }}>
                    <Mascot variant={mascotFor(g)} size={44} animated={false} />
                  </View>
                </LinearGradient>
                <View className="ml-3 flex-1">
                  <Text numberOfLines={1} className="font-body-black text-base text-white">
                    {g.title}
                  </Text>
                  <Text className="font-body text-xs" style={{ color: MUTED }}>
                    Played {plays[g.id] ?? 0} {plays[g.id] === 1 ? "time" : "times"}
                  </Text>
                </View>
                <Text className="font-body-black text-xl text-white">{best[g.id] ?? "–"}</Text>
                <Text className="ml-1 mt-1 font-body-semi text-xs" style={{ color: MUTED }}>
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
