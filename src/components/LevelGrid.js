import { Ionicons } from "@expo/vector-icons";
import { Text, View } from "react-native";
import Animated, { ZoomIn } from "react-native-reanimated";

import { cardShadow, display, INK } from "../theme";
import PressableScale from "./PressableScale";

/** Three stars, with the unearned ones faded (`dark`: icons for night stages). */
export function Stars({ count, size = 18, dark = false }) {
  if (dark) {
    return (
      <View className="flex-row" style={{ gap: 1 }}>
        {[0, 1, 2].map((i) => (
          <Ionicons
            key={i}
            name="star"
            size={size}
            color={i < count ? "#FFD84D" : "rgba(255,255,255,0.18)"}
          />
        ))}
      </View>
    );
  }
  return (
    <View className="flex-row">
      {[0, 1, 2].map((i) => (
        <Text key={i} style={{ fontSize: size, opacity: i < count ? 1 : 0.25 }}>
          ⭐
        </Text>
      ))}
    </View>
  );
}

/** Total stars earned across a game's levels. */
export const totalStars = (progress) =>
  Object.values(progress).reduce((sum, l) => sum + (l.stars ?? 0), 0);

/** The level to play next: the first unlocked level without a star (null when all are cleared). */
export function nextLevel(count, progress) {
  for (let n = 1; n <= count; n++) {
    const unlocked = n === 1 || progress[n - 1]?.stars > 0;
    if (unlocked && !(progress[n]?.stars > 0)) return n;
  }
  return null;
}

/**
 * A level on a night stage: a glass tile; the next one glows in the accent with
 * a PLAY tag, perfect (3-star) ones are tinted gold, locked ones fade back.
 */
function DarkTile({ n, name, stars, locked, isNext, perfect, accent }) {
  return (
    <View
      style={{
        alignItems: "center",
        borderRadius: 24,
        paddingHorizontal: 8,
        paddingTop: 12,
        paddingBottom: 12,
        backgroundColor: locked
          ? "rgba(255,255,255,0.04)"
          : isNext
            ? "rgba(255,255,255,0.13)"
            : perfect
              ? "rgba(255,216,77,0.09)"
              : "rgba(255,255,255,0.07)",
        borderWidth: isNext ? 2 : 1,
        borderColor: isNext
          ? accent
          : perfect
            ? "rgba(255,216,77,0.55)"
            : locked
              ? "rgba(255,255,255,0.06)"
              : "rgba(255,255,255,0.1)",
        shadowColor: accent,
        shadowOpacity: isNext ? 0.5 : 0,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 0 },
      }}
    >
      {locked ? (
        <View className="h-[44px] items-center justify-center">
          <Ionicons name="lock-closed" size={20} color="rgba(255,255,255,0.3)" />
        </View>
      ) : (
        <Text style={[display(34), { color: isNext ? accent : "#FFFFFF" }]}>{n}</Text>
      )}
      <Text
        numberOfLines={1}
        className="font-body-bold text-[11px]"
        style={{ color: locked ? "rgba(255,255,255,0.35)" : "rgba(255,255,255,0.75)" }}
      >
        {name}
      </Text>
      <View className="mt-1.5">
        <Stars count={stars} size={12} dark />
      </View>
      {isNext && (
        <View
          style={{ backgroundColor: accent, position: "absolute", top: -10 }}
          className="flex-row items-center rounded-full px-2.5 py-0.5"
        >
          <Ionicons name="play" size={9} color={INK} />
          <Text className="ml-0.5 font-body-black text-[10px] text-ink">PLAY</Text>
        </View>
      )}
      {perfect && !isNext && (
        <View style={{ position: "absolute", top: 8, right: 8 }}>
          <Ionicons name="trophy" size={12} color="#FFD84D" />
        </View>
      )}
    </View>
  );
}

/**
 * Grid of numbered level cards with stars. A level unlocks once the one
 * before it has at least one star. `progress` is { [levelNumber]: { stars } }.
 * The next level to play is ringed in the game's `accent` with a PLAY tag;
 * perfect 3-star levels turn gold. `dark` draws glass tiles for night stages.
 */
export default function LevelGrid({ levels, progress, onPick, accent = "#141414", dark = false }) {
  const next = nextLevel(levels.length, progress);
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
      {levels.map((lvl, i) => {
        const n = i + 1;
        const stars = progress[n]?.stars ?? 0;
        const locked = n > 1 && !(progress[n - 1]?.stars > 0);
        const isNext = n === next;
        const perfect = stars === 3;
        return (
          <Animated.View
            key={n}
            entering={ZoomIn.delay(Math.min(40 * i, 600))}
            style={{ width: "30.5%" }}
          >
            <PressableScale
              onPress={() => !locked && onPick(i)}
              disabled={locked}
              accessibilityLabel={`Level ${n}`}
            >
              {dark ? (
                <DarkTile
                  n={n}
                  name={lvl.name}
                  stars={stars}
                  locked={locked}
                  isNext={isNext}
                  perfect={perfect}
                  accent={accent}
                />
              ) : (
                <View
                  style={[
                    cardShadow,
                    {
                      opacity: locked ? 0.55 : 1,
                      borderWidth: 3,
                      borderColor: isNext ? accent : perfect ? "#FFC83D" : "transparent",
                      backgroundColor: perfect ? "#FFF8DC" : "#FFFFFF",
                    },
                  ]}
                  className="items-center rounded-3xl px-2 pb-3 pt-2"
                >
                  {locked ? (
                    <View className="h-[46px] items-center justify-center">
                      <Ionicons name="lock-closed" size={24} color="#9A98A8" />
                    </View>
                  ) : (
                    <Text style={[display(40), isNext && { color: accent }]}>{n}</Text>
                  )}
                  <Text numberOfLines={1} className="font-body-bold text-[11px] text-ink-mute">
                    {lvl.name}
                  </Text>
                  <View className="mt-1">
                    <Stars count={stars} size={13} />
                  </View>
                  {isNext && (
                    <View
                      style={{ backgroundColor: accent, position: "absolute", top: -9 }}
                      className="flex-row items-center rounded-full px-2.5 py-0.5"
                    >
                      <Ionicons name="play" size={9} color="#FFFFFF" />
                      <Text className="ml-0.5 font-body-black text-[10px] text-white">PLAY</Text>
                    </View>
                  )}
                </View>
              )}
            </PressableScale>
          </Animated.View>
        );
      })}
    </View>
  );
}
