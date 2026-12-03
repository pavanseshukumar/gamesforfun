import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { Text, View } from "react-native";
import Animated, {
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";

import { playRoute } from "../../games/playRoute";
import { FONTS, INK, display } from "../../theme";
import { GLASS, GOLD } from "../BuddyPage";
import PressableScale from "../PressableScale";
import { usePagerHold } from "../SwipeTabs";
import { stageFor } from "../stage/stages";
import GameArt from "./GameArt";

const GAP = 12;

/** What each library category is called on a card's kicker. */
export const CATEGORY_LABEL = { action: "Action", puzzle: "Puzzle", brain: "Brain game" };

/** Stars earned, or "Endless" for games without levels. */
export function ProgressLabel({ game, progress, color = "#FFFFFF", size = 13 }) {
  const endless = game.endless || !progress.maxStars;
  return (
    <View className="flex-row items-center">
      <Ionicons
        name={endless ? "infinite" : "star"}
        size={size + 1}
        color={endless ? color : "#FFD84D"}
      />
      <Text
        className="ml-1 font-body-bold"
        style={{ color, fontSize: size, lineHeight: size * 1.35 }}
      >
        {endless ? "Endless" : `${progress.stars}/${progress.maxStars}`}
      </Text>
    </View>
  );
}

/**
 * The spotlight card: dark glass around the game's bright scene, a category
 * kicker in the game's light accent, gold stars and a glowing accent Play pill.
 */
function ShowcaseCard({ game, progress, width }) {
  const ratio = progress.maxStars ? progress.stars / progress.maxStars : 0;
  const { accent, light } = stageFor(game.id);
  // The game's scene is the card's own window, as wide as the card.
  const artW = width - 12;
  const artH = Math.round(artW * 0.6);
  return (
    <PressableScale
      onPress={() => router.push(playRoute(game))}
      scaleTo={0.97}
      accessibilityRole="button"
      accessibilityLabel={`Play ${game.title}`}
    >
      <View style={{ width, borderRadius: 38, padding: 6, ...GLASS }}>
        <GameArt game={game} width={artW} height={artH} radius={32} fit="meet" animated />
        <View style={{ paddingHorizontal: 14, paddingTop: 12, paddingBottom: 10 }}>
          {CATEGORY_LABEL[game.category] && (
            <Text
              style={{
                fontFamily: FONTS.black,
                fontSize: 12,
                letterSpacing: 1.4,
                textTransform: "uppercase",
                color: light ?? accent,
              }}
            >
              {CATEGORY_LABEL[game.category]}
            </Text>
          )}
          <Text
            style={[display(34), { color: "#FFFFFF" }]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
          >
            {game.title}
          </Text>
          <Text
            className="font-body-semi text-[15px] leading-5"
            style={{ color: "rgba(255,255,255,0.65)" }}
            numberOfLines={2}
          >
            {game.tagline}
          </Text>
          <View className="mt-3 flex-row items-center justify-between">
            <View style={{ flex: 1, marginRight: 14 }}>
              <ProgressLabel game={game} progress={progress} />
              {!game.endless && progress.maxStars > 0 && (
                <View
                  className="mt-1.5 h-1.5 overflow-hidden rounded-full"
                  style={{ maxWidth: 140, backgroundColor: "rgba(255,255,255,0.12)" }}
                >
                  <View
                    style={{
                      width: `${Math.round(ratio * 100)}%`,
                      height: "100%",
                      borderRadius: 99,
                      backgroundColor: GOLD,
                    }}
                  />
                </View>
              )}
            </View>
            <View
              style={{
                borderRadius: 999,
                shadowColor: accent,
                shadowOpacity: 0.5,
                shadowRadius: 12,
                shadowOffset: { width: 0, height: 3 },
                elevation: 6,
              }}
            >
              <LinearGradient
                colors={[light ?? accent, accent]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{
                  borderRadius: 999,
                  flexDirection: "row",
                  alignItems: "center",
                  paddingHorizontal: 22,
                  paddingVertical: 12,
                }}
              >
                <Ionicons name="play" size={16} color={INK} />
                <Text className="ml-1.5 font-body-black text-base text-ink">Play</Text>
              </LinearGradient>
            </View>
          </View>
        </View>
      </View>
    </PressableScale>
  );
}

function Dot({ i, x, step }) {
  const style = useAnimatedStyle(() => {
    const d = Math.min(1, Math.abs(x.value / step - i));
    return { width: interpolate(d, [0, 1], [22, 8]), opacity: interpolate(d, [0, 1], [1, 0.3]) };
  });
  return (
    <Animated.View
      style={[{ height: 8, borderRadius: 4, marginHorizontal: 3, backgroundColor: GOLD }, style]}
    />
  );
}

/**
 * Today's spotlight: big showcase cards for a few picked games. Swipe between
 * them; the next one peeks in from the right edge.
 */
export default function Spotlight({ picks, progressOf, screenWidth }) {
  // Phones: one card with the next peeking in. Tablets: two side by side, plus a peek.
  const twoUp = screenWidth >= 700;
  const width = twoUp ? Math.floor((screenWidth - 40 - GAP * 2 - 40) / 2) : screenWidth - 40 - 28;
  const step = width + GAP;
  const hold = usePagerHold(); // the carousel scrolls, not the tabs
  const x = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    x.set(e.contentOffset.x);
  });

  return (
    <View>
      <Animated.ScrollView
        {...hold}
        horizontal
        decelerationRate="fast"
        snapToInterval={step}
        disableIntervalMomentum
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={{
          paddingHorizontal: 20,
          gap: GAP,
          paddingTop: 6,
          paddingBottom: 18,
        }}
      >
        {picks.map((g) => (
          <ShowcaseCard key={g.id} game={g} progress={progressOf(g)} width={width} />
        ))}
      </Animated.ScrollView>
      {picks.length > 1 && (
        <View className="flex-row justify-center">
          {picks.map((g, i) => (
            <Dot key={g.id} i={i} x={x} step={step} />
          ))}
        </View>
      )}
    </View>
  );
}
