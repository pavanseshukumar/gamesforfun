import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { ScrollView, Text, useWindowDimensions, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { IconButton } from "../../components/Buttons";
import GameCard from "../../components/GameCard";
import TodayPath from "../../components/home/TodayPath";
import Mascot, { MASCOTS } from "../../components/Mascot";
import BuddyField, { auraColour, toneFor } from "../../components/onboarding/BuddyField";
import PressableScale from "../../components/PressableScale";
import { ARCADE } from "../../games/registry";
import useAchievements from "../../games/useAchievements";
import useOutfit from "../../games/useOutfit";
import { fitSize } from "../../lib/fitText";
import { useLaunch } from "../../lib/launch";
import { useGameStore } from "../../store/useGameStore";
import { cardShadow, display, FONTS, INK } from "../../theme";

/** Flame chip: the day streak, or a nudge to start one. */
function Streak({ streak }) {
  const on = streak > 0;
  return (
    <View
      style={cardShadow}
      className="flex-row items-center rounded-full bg-white px-3.5 py-2"
      accessible
      accessibilityLabel={on ? `${streak}-day streak` : "No streak yet. Play today to start one."}
    >
      <Ionicons
        name={on ? "flame" : "flame-outline"}
        size={18}
        color={on ? "#FF7A1A" : "#8C8A9A"}
      />
      <Text className="ml-1 font-body-black text-base text-ink">{on ? streak : "0"}</Text>
    </View>
  );
}

/**
 * Home: today's adventure. The player's buddy colour fills the screen; the
 * day's goals and puzzle are stops on a path the buddy walks; every game sits
 * underneath.
 */
export default function Home() {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // Replays the entrance once the splash starts leaving, so Home arrives on cue.
  const revealed = useLaunch((s) => s.revealed);
  const name = useGameStore((s) => s.name);
  const avatar = useGameStore((s) => s.avatar);
  const best = useGameStore((s) => s.best);
  const streak = useGameStore((s) => s.streak);
  const { outfit } = useOutfit();
  const { unseen } = useAchievements();

  const buddy = MASCOTS[avatar] ? avatar : "mochi";
  const tone = toneFor(buddy);
  const column = Math.min(width, 520) - 40;
  const firstName = (name || "Player").split(" ")[0];
  const hello = `Hey ${firstName}!`;
  const cardWidth = Math.min(width * 0.62, 260);

  return (
    <BuddyField buddy={buddy} lightTop="7%" lightLeft="86%" small>
      <ScrollView
        key={revealed ? "shown" : "waiting"}
        contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: 150 }}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View entering={FadeIn.duration(350)} style={{ paddingHorizontal: 20 }}>
          <View className="flex-row items-center">
            <View className="flex-1 pr-3">
              <Text
                numberOfLines={1}
                style={[display(fitSize(hello, column - 150, 40)), { color: tone }]}
                accessibilityRole="header"
              >
                {hello}
              </Text>
              <Text
                style={{
                  fontFamily: FONTS.semi,
                  fontSize: 16,
                  lineHeight: 22,
                  color: tone,
                  opacity: 0.8,
                }}
              >
                Today&apos;s adventure
              </Text>
            </View>
            <Streak streak={streak} />
            <View style={{ width: 10 }} />
            {/* The player's own buddy opens Profile (Trophies and Settings live there). */}
            {/* A halo in the buddy's colour, so it reads as yours on the night field. */}
            <View
              pointerEvents="none"
              style={{
                position: "absolute",
                right: -8,
                width: 68,
                height: 68,
                borderRadius: 34,
                backgroundColor: auraColour(buddy),
                opacity: 0.35,
              }}
            />
            <IconButton
              label={unseen ? `My profile, ${unseen} new trophies` : "My profile"}
              badge={unseen || null}
              onPress={() => router.push("/profile")}
              size={52}
            >
              {/* The buddy's body sits ~57% down its drawing (ears on top), so lift it by
                  that offset to centre the body, not the box, in the circle. */}
              <View style={{ transform: [{ translateY: -Math.round(40 * 1.1 * 0.07) }] }}>
                <Mascot variant={buddy} size={40} animated={false} outfit={outfit} />
              </View>
            </IconButton>
          </View>
        </Animated.View>

        <View style={{ alignItems: "center", marginTop: 8 }}>
          <TodayPath width={column} buddy={buddy} outfit={outfit} />
        </View>

        <View className="mt-4 flex-row items-end justify-between px-5">
          <Text style={[display(28), { color: tone }]}>All games</Text>
          <PressableScale
            onPress={() => router.navigate("/games")}
            accessibilityRole="button"
            accessibilityLabel={`See all ${ARCADE.length} games`}
          >
            <View
              className="mb-1 flex-row items-center rounded-full bg-white px-3.5 py-2"
              style={cardShadow}
            >
              <Text className="font-body-bold text-sm text-ink">See all {ARCADE.length}</Text>
              <Ionicons name="chevron-forward" size={14} color={INK} style={{ marginLeft: 2 }} />
            </View>
          </PressableScale>
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={cardWidth + 16}
          decelerationRate="fast"
          contentContainerStyle={{
            paddingHorizontal: 20,
            paddingTop: 12,
            paddingBottom: 24,
            gap: 16,
          }}
        >
          {ARCADE.map((game, i) => (
            <GameCard
              key={game.id}
              game={game}
              index={i}
              best={best[game.id]}
              width={cardWidth}
              showIndex={false}
            />
          ))}
        </ScrollView>
      </ScrollView>
    </BuddyField>
  );
}
