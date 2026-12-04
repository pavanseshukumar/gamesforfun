import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useCallback, useMemo } from "react";
import { ScrollView, Text, useWindowDimensions, View } from "react-native";
import Animated, { FadeIn, FadeInDown, FadeOut } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { GLASS, GOLD, Kicker, MUTED } from "../../components/BuddyPage";
import Shelf from "../../components/games/Shelf";
import DailyCard from "../../components/home/DailyCard";
import QuestList from "../../components/home/QuestList";
import useToday from "../../components/home/useToday";
import Mascot, { MASCOTS } from "../../components/Mascot";
import BuddyField, { auraColour } from "../../components/onboarding/BuddyField";
import PressableScale from "../../components/PressableScale";
import { progressFor, recentlyPlayed } from "../../games/library";
import { ARCADE } from "../../games/registry";
import useAchievements from "../../games/useAchievements";
import useOutfit from "../../games/useOutfit";
import { fitSize } from "../../lib/fitText";
import { useLaunch } from "../../lib/launch";
import { levelInfo } from "../../lib/progress";
import { useGameStore } from "../../store/useGameStore";
import { display, FONTS, INK } from "../../theme";
import useScrollTopOnFocus from "../../lib/useScrollTopOnFocus";

const AVATAR = 58;

/** The player's buddy in a ring of its own colour; opens Profile (with the new-trophy count). */
function Avatar({ buddy, outfit, aura, unseen }) {
  return (
    <PressableScale
      onPress={() => router.push("/profile")}
      accessibilityRole="button"
      accessibilityLabel={unseen ? `My profile, ${unseen} new trophies` : "My profile"}
    >
      <View
        style={{
          width: AVATAR,
          height: AVATAR,
          borderRadius: AVATAR / 2,
          borderWidth: 2,
          borderColor: aura,
          backgroundColor: `${aura}33`,
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
        }}
      >
        {/* The body sits ~57% down the drawing (ears on top): lift it to centre the body. */}
        <View style={{ transform: [{ translateY: 4 }] }}>
          <Mascot variant={buddy} size={AVATAR * 0.7} animated={false} outfit={outfit} />
        </View>
      </View>
      {unseen ? (
        <View
          style={{
            position: "absolute",
            top: -3,
            right: -3,
            minWidth: 22,
            height: 22,
            borderRadius: 11,
            paddingHorizontal: 5,
            backgroundColor: GOLD,
            borderWidth: 2,
            borderColor: "#1B1840",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text className="font-body-black text-[11px] text-ink">{unseen}</Text>
        </View>
      ) : null}
    </PressableScale>
  );
}

/** Flame pill: the day streak, or a nudge to start one. */
function Streak({ streak }) {
  const on = streak > 0;
  return (
    <View
      style={{
        ...GLASS,
        borderRadius: 999,
        borderColor: on ? "rgba(255,154,77,0.35)" : GLASS.borderColor,
      }}
      className="flex-row items-center px-3.5 py-2"
      accessible
      accessibilityLabel={on ? `${streak}-day streak` : "No streak yet. Play today to start one."}
    >
      <Ionicons
        name={on ? "flame" : "flame-outline"}
        size={18}
        color={on ? "#FF9A4D" : "rgba(255,255,255,0.5)"}
      />
      <Text className="ml-1 font-body-black text-base text-white">{streak}</Text>
    </View>
  );
}

/**
 * Home: the player's buddy and today's adventure (one big next step), today's
 * quests as glass rows ending with the bonus gift, then a shelf of games.
 */
export default function Home() {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const scroller = useScrollTopOnFocus(); // back at the top on every visit
  // Replays the entrance once the splash starts leaving, so Home arrives on cue.
  const revealed = useLaunch((s) => s.revealed);
  const name = useGameStore((s) => s.name);
  const avatar = useGameStore((s) => s.avatar);
  const xp = useGameStore((s) => s.xp);
  const streak = useGameStore((s) => s.streak);
  const best = useGameStore((s) => s.best);
  const plays = useGameStore((s) => s.plays);
  const levels = useGameStore((s) => s.levels);
  const lastPlayed = useGameStore((s) => s.lastPlayed);
  const { outfit } = useOutfit();
  const { unseen } = useAchievements();
  const today = useToday();

  const buddy = MASCOTS[avatar] ? avatar : "mochi";
  const aura = auraColour(buddy);
  const column = Math.min(width, 560) - 40;
  const firstName = (name || "Player").split(" ")[0];
  const hello = `Hey ${firstName}!`;
  const lv = levelInfo(xp);
  const dateLabel = new Date().toLocaleDateString(undefined, {
    weekday: "long",
    month: "short",
    day: "numeric",
  });

  // Games, most recently played first.
  const state = useMemo(
    () => ({ best, plays, levels, lastPlayed }),
    [best, plays, levels, lastPlayed],
  );
  const progressOf = useCallback((g) => progressFor(g, state), [state]);
  const shelf = useMemo(() => {
    const recent = recentlyPlayed(ARCADE, state);
    return [...recent, ...ARCADE.filter((g) => !recent.includes(g))];
  }, [state]);

  return (
    <BuddyField buddy={buddy} lightTop="18%" lightLeft="22%">
      <ScrollView
        ref={scroller}
        contentContainerStyle={{ paddingTop: insets.top + 10, paddingBottom: 150 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Keyed on the splash so the entrance replays as it leaves; only this part
            remounts, not the scroll view and the game shelf below. */}
        <View key={revealed ? "shown" : "waiting"} style={{ width: column, alignSelf: "center" }}>
          <Animated.View
            entering={FadeIn.duration(350)}
            style={{ flexDirection: "row", alignItems: "center" }}
          >
            <Avatar buddy={buddy} outfit={outfit} aura={aura} unseen={unseen} />
            <View style={{ flex: 1, marginLeft: 12, marginRight: 10 }}>
              <Text
                numberOfLines={1}
                style={{
                  fontFamily: FONTS.black,
                  fontSize: 11,
                  letterSpacing: 1.3,
                  textTransform: "uppercase",
                  color: GOLD,
                }}
              >
                {dateLabel}
              </Text>
              <Text
                numberOfLines={1}
                style={[display(fitSize(hello, column - 170, 32)), { color: "#FFFFFF" }]}
                accessibilityRole="header"
              >
                {hello}
              </Text>
              <View className="flex-row items-center">
                <Ionicons name="ribbon" size={13} color={GOLD} />
                <Text
                  numberOfLines={1}
                  style={{ fontFamily: FONTS.semi, fontSize: 13, color: MUTED, marginLeft: 4 }}
                >
                  Level {lv.level} · {lv.toNext} XP to level {lv.level + 1}
                </Text>
              </View>
            </View>
            <Streak streak={streak} />
          </Animated.View>

          {/* Today's adventure: progress up top, then the quest trail. */}
          <Animated.View entering={FadeInDown.duration(400).delay(60)} style={{ marginTop: 24 }}>
            <View className="flex-row items-end justify-between">
              <View>
                <Kicker style={{ marginLeft: 0, marginBottom: 0 }}>Today&apos;s adventure</Kicker>
                <Text style={[display(26), { color: "#FFFFFF" }]}>
                  {today.next ? "Your quests" : "All done today!"}
                </Text>
              </View>
              <Text
                className="mb-1 font-body-black text-base text-white"
                accessibilityLabel={`${today.done} of ${today.total} quests done`}
              >
                {today.done}
                <Text style={{ color: MUTED }}> of {today.total} done</Text>
              </Text>
            </View>
            <View style={{ flexDirection: "row", gap: 5, marginTop: 10, marginBottom: 18 }}>
              {Array.from({ length: today.total }, (_, i) => (
                <View
                  key={i}
                  style={{
                    flex: 1,
                    height: 6,
                    borderRadius: 3,
                    backgroundColor: i < today.done ? GOLD : "rgba(255,255,255,0.14)",
                  }}
                />
              ))}
            </View>
            <QuestList
              quests={today.quests}
              gift={today.gift}
              buddy={buddy}
              outfit={outfit}
              glow={aura}
            />
          </Animated.View>

          {/* The daily puzzle stands apart from the quests, with its own streak. */}
          <Animated.View entering={FadeInDown.duration(400).delay(240)} style={{ marginTop: 26 }}>
            <DailyCard />
          </Animated.View>
        </View>

        <Shelf
          title="Play a game"
          icon="game-controller"
          color="#7AA6FF"
          tone="#FFFFFF"
          games={shelf}
          progressOf={progressOf}
          shape="tall"
          onSeeAll={() => router.navigate("/games")}
        />
      </ScrollView>

      {today.toast ? (
        <Animated.View
          entering={FadeIn.duration(200)}
          exiting={FadeOut.duration(200)}
          pointerEvents="none"
          style={{ position: "absolute", top: insets.top + 12, left: 0, right: 0 }}
          accessibilityLiveRegion="polite"
        >
          <View
            className="flex-row items-center self-center rounded-full px-4 py-2"
            style={{ backgroundColor: GOLD }}
          >
            <Ionicons name="sparkles" size={15} color={INK} />
            <Text className="ml-1.5 font-body-black text-base text-ink">{today.toast}</Text>
          </View>
        </Animated.View>
      ) : null}
    </BuddyField>
  );
}
