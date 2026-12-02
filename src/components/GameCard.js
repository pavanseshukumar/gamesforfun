import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Text, View } from "react-native";
import Animated, { FadeInRight } from "react-native-reanimated";

import { cardShadow, display } from "../theme";
import GameArt from "./games/GameArt";
import PressableScale from "./PressableScale";
import { playRoute } from "../games/playRoute";

/** Tall carousel card for the home screen: scene art (shared with the Games tab) + info. */
export default function GameCard({ game, index, best, width, showIndex = true }) {
  return (
    <Animated.View entering={FadeInRight.delay(200 + index * 120)}>
      <PressableScale onPress={() => router.push(playRoute(game))} scaleTo={0.96}>
        <View
          style={[{ width, borderRadius: 30, backgroundColor: "#FFFFFF", padding: 10 }, cardShadow]}
        >
          <View>
            {/* Same scene art as the Games tab, so a game looks the same everywhere. */}
            <GameArt game={game} width={width - 20} height={168} radius={22} animated={index < 3} />
            {showIndex ? (
              <Text
                style={[
                  display(64),
                  { position: "absolute", left: 12, top: 0, color: "#FFFFFF", opacity: 0.95 },
                ]}
              >
                {index + 1}
              </Text>
            ) : null}
          </View>

          <View className="px-2 pb-1 pt-3">
            <Text className="font-body-black text-xl text-ink">{game.title}</Text>
            <Text className="mt-0.5 font-body text-[13px] text-ink-mute">{game.tagline}</Text>
            <View className="mt-3 flex-row items-center justify-between">
              <View className="flex-row items-center rounded-full bg-[#F3F3F6] px-3 py-1.5">
                <Ionicons name="trophy" size={13} color="#E0A100" />
                <Text className="ml-1.5 font-body-bold text-xs text-ink">
                  {best != null ? `${best} ${game.unit}` : "No record"}
                </Text>
              </View>
              <View className="h-10 w-10 items-center justify-center rounded-full bg-ink">
                <Ionicons name="play" size={16} color="#fff" style={{ marginLeft: 2 }} />
              </View>
            </View>
          </View>
        </View>
      </PressableScale>
    </Animated.View>
  );
}
