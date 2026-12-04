import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { FlatList, Platform, Text, View } from "react-native";

import { playRoute } from "../../games/playRoute";
import { display } from "../../theme";
import { GLASS, GOLD } from "../BuddyPage";
import PressableScale from "../PressableScale";
import { stageFor } from "../stage/stages";
import GameArt from "./GameArt";
import { ProgressLabel } from "./Spotlight";

// Card width and gap per shape, so the list can place cards without measuring them.
const CARD_W = { tall: 158, wide: 272, mini: 92 };
const PAD = 20;

const keyOf = (g) => g.id;

function NewTag() {
  return (
    <View
      className="absolute left-2 top-2 rounded-full px-2 py-0.5"
      style={{ backgroundColor: "#FFD84D" }}
    >
      <Text className="font-body-black text-[10px] text-ink">NEW</Text>
    </View>
  );
}

/** Portrait card: art window on top, title and progress below. */
function TallCard({ game, progress, showNew }) {
  const w = 158;
  return (
    <View style={{ width: w, borderRadius: 26, padding: 8, ...GLASS }}>
      <View>
        <GameArt game={game} width={142} height={132} />
        {showNew && progress.isNew && <NewTag />}
      </View>
      <View className="px-1.5 pb-1 pt-2">
        <Text numberOfLines={1} className="font-body-black text-base text-white">
          {game.title}
        </Text>
        <Text
          numberOfLines={2}
          className="h-8 font-body text-xs leading-4"
          style={{ color: "rgba(255,255,255,0.6)" }}
        >
          {game.tagline}
        </Text>
        <View className="mt-1.5">
          <ProgressLabel game={game} progress={progress} size={12} />
        </View>
      </View>
    </View>
  );
}

/** Landscape card: art square on the left, details and a progress bar on the right. */
function WideCard({ game, progress, showNew }) {
  const ratio = progress.maxStars ? progress.stars / progress.maxStars : 0;
  return (
    <View style={{ width: 272, borderRadius: 26, padding: 8, flexDirection: "row", ...GLASS }}>
      <View>
        <GameArt game={game} width={104} height={104} />
        {showNew && progress.isNew && <NewTag />}
      </View>
      <View
        style={{
          flex: 1,
          paddingHorizontal: 12,
          paddingVertical: 6,
          justifyContent: "space-between",
        }}
      >
        <View>
          <Text numberOfLines={1} className="font-body-black text-base text-white">
            {game.title}
          </Text>
          <Text
            numberOfLines={2}
            className="font-body text-xs leading-4"
            style={{ color: "rgba(255,255,255,0.6)" }}
          >
            {game.tagline}
          </Text>
        </View>
        <View>
          <ProgressLabel game={game} progress={progress} size={12} />
          {!game.endless && progress.maxStars > 0 && (
            <View
              className="mt-1 h-1.5 overflow-hidden rounded-full"
              style={{ backgroundColor: "rgba(255,255,255,0.12)" }}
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
      </View>
    </View>
  );
}

/** Small round card for "Jump back in": the game's scene in a ring of its accent. */
function MiniCard({ game }) {
  const { accent } = stageFor(game.id);
  return (
    <View style={{ width: 92, alignItems: "center" }}>
      <View
        style={{
          borderRadius: 46,
          padding: 3,
          borderWidth: 2,
          borderColor: accent,
          backgroundColor: "rgba(255,255,255,0.06)",
          shadowColor: accent,
          shadowOpacity: 0.45,
          shadowRadius: 10,
          shadowOffset: { width: 0, height: 0 },
        }}
      >
        <GameArt game={game} width={84} height={84} radius={42} />
      </View>
    </View>
  );
}

const CARDS = { tall: TallCard, wide: WideCard, mini: MiniCard };

/**
 * One themed shelf: a medallion and title, then the games scrolling sideways.
 * `shape` picks the card: tall, wide or mini.
 */
export default function Shelf({
  title,
  icon,
  color,
  tone,
  games,
  progressOf,
  shape = "tall",
  showNew = false, // "NEW" tags only mean something once some games have been played
  onSeeAll = null, // shows a "See all" link in place of the game count
}) {
  const Card = CARDS[shape];
  const gap = shape === "mini" ? 10 : 14;
  const step = (CARD_W[shape] ?? CARD_W.tall) + gap;
  return (
    <View style={{ marginTop: 26 }}>
      <View className="flex-row items-center px-5">
        <View
          style={{
            width: 36,
            height: 36,
            borderRadius: 18,
            borderWidth: 1,
            borderColor: `${color}55`,
            backgroundColor: `${color}24`,
            alignItems: "center",
            justifyContent: "center",
            marginRight: 10,
          }}
        >
          <Ionicons name={icon} size={18} color={color} />
        </View>
        <Text style={[display(26), { color: tone, flex: 1 }]} accessibilityRole="header">
          {title}
        </Text>
        {onSeeAll ? (
          <PressableScale
            onPress={onSeeAll}
            accessibilityRole="button"
            accessibilityLabel={`See all ${games.length} games`}
          >
            <View
              className="flex-row items-center px-3 py-1.5"
              style={{ ...GLASS, borderRadius: 999 }}
            >
              <Text className="font-body-bold text-sm text-white">See all</Text>
              <Ionicons
                name="chevron-forward"
                size={14}
                color="#FFFFFF"
                style={{ marginLeft: 2 }}
              />
            </View>
          </PressableScale>
        ) : (
          shape !== "mini" && (
            <Text className="font-body-bold text-sm" style={{ color: "rgba(255,255,255,0.5)" }}>
              {games.length} {games.length === 1 ? "game" : "games"}
            </Text>
          )
        )}
      </View>
      {/* A windowed list: a shelf holds every game, and each card is an SVG
          scene, so only the cards near the screen are drawn. */}
      <FlatList
        horizontal
        data={games}
        keyExtractor={keyOf}
        showsHorizontalScrollIndicator={false}
        initialNumToRender={shape === "mini" ? 5 : 3}
        maxToRenderPerBatch={3}
        windowSize={3}
        removeClippedSubviews={Platform.OS === "android"}
        getItemLayout={(_, index) => ({ length: step, offset: PAD + step * index, index })}
        contentContainerStyle={{
          paddingHorizontal: PAD,
          paddingTop: 12,
          paddingBottom: 16,
          gap,
        }}
        renderItem={({ item: g }) => (
          <PressableScale
            onPress={() => router.push(playRoute(g))}
            scaleTo={0.95}
            accessibilityRole="button"
            accessibilityLabel={`Play ${g.title}`}
          >
            <Card game={g} progress={progressOf(g)} showNew={showNew} />
            {shape === "mini" && (
              <Text
                numberOfLines={1}
                className="mt-1.5 text-center font-body-bold text-xs"
                style={{ color: tone, width: 92 }}
              >
                {g.title}
              </Text>
            )}
          </PressableScale>
        )}
      />
    </View>
  );
}
