import { Ionicons } from "@expo/vector-icons";
import { memo } from "react";
import { Text, View } from "react-native";

import { EMPTY_OUTFIT, needText } from "../../games/wardrobe";
import { INK } from "../../theme";
import Mascot from "../Mascot";
import PressableScale from "../PressableScale";

const GOLD = "#FFD84D";

const PAD = 6; // inside the tile, around the picture
const BORDER = 2; // the same on every tile, so nothing shifts when one is worn

/**
 * One wardrobe swatch: the whole buddy wearing the item, centred, its name,
 * and either "Wearing" or what unlocks it. `accent` (the buddy's glow) rings
 * the worn one.
 */
function Swatch({
  item,
  slot,
  avatar,
  width,
  worn,
  unlocked,
  progress,
  onPick,
  accent = "#FFFFFF",
}) {
  const outfit = item ? { ...EMPTY_OUTFIT, [slot]: item.id } : EMPTY_OUTFIT;
  // The picture fills the tile's inner width; the buddy (200×220) fits inside it.
  const win = width - 2 * (PAD + BORDER);
  const size = Math.floor((win * 0.94) / 1.1);
  return (
    <PressableScale
      onPress={() => onPick(item)}
      hapticFeedback={false}
      scaleTo={0.94}
      accessibilityRole="button"
      accessibilityLabel={
        item
          ? `${item.name}${unlocked ? "" : `, locked, unlocks at ${needText(item.need)}`}`
          : "Wear nothing here"
      }
      accessibilityState={{ selected: worn }}
      style={{ width }}
    >
      <View
        style={{
          borderRadius: 24,
          padding: PAD,
          borderWidth: BORDER,
          borderColor: worn ? accent : "rgba(255,255,255,0.08)",
          // The worn one glows in the buddy's colour, like the next level on a level list.
          shadowColor: accent,
          shadowOpacity: worn ? 0.5 : 0,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 0 },
          backgroundColor: worn
            ? `${accent}22`
            : unlocked
              ? "rgba(255,255,255,0.07)"
              : "rgba(255,255,255,0.03)",
        }}
      >
        <View
          style={{
            width: win,
            height: win,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <View style={{ opacity: unlocked ? 1 : 0.35 }}>
            <Mascot variant={avatar} size={size} animated={false} outfit={outfit} />
          </View>
          {!item && (
            <View
              className="absolute left-0 top-0 h-7 w-7 items-center justify-center rounded-full"
              style={{ backgroundColor: "rgba(255,255,255,0.16)" }}
            >
              <Ionicons name="close" size={16} color="#FFFFFF" />
            </View>
          )}
          {(worn || !unlocked) && (
            <View
              className="absolute right-0 top-0 h-7 w-7 items-center justify-center rounded-full"
              style={{ backgroundColor: worn ? accent : "rgba(10,9,32,0.75)" }}
            >
              <Ionicons
                name={worn ? "checkmark" : "lock-closed"}
                size={worn ? 16 : 13}
                color={worn ? INK : GOLD}
              />
            </View>
          )}
        </View>
        <View className="items-center px-1 pb-1 pt-1.5">
          <Text numberOfLines={1} className="font-body-black text-xs text-white">
            {item ? item.name : "None"}
          </Text>
          {unlocked ? (
            <Text
              className="font-body-semi text-[11px]"
              style={{ color: worn ? accent : "rgba(255,255,255,0.55)" }}
            >
              {worn ? "Wearing" : "Tap to wear"}
            </Text>
          ) : (
            <View className="w-full items-center">
              <Text
                numberOfLines={1}
                className="font-body-bold text-[11px]"
                style={{ color: "rgba(255,255,255,0.6)" }}
              >
                {needText(item.need)}
              </Text>
              <View
                className="mt-0.5 h-1.5 w-4/5 overflow-hidden rounded-full"
                style={{ backgroundColor: "rgba(255,255,255,0.12)" }}
              >
                <View
                  className="h-full rounded-full"
                  style={{ width: `${Math.round(progress * 100)}%`, backgroundColor: GOLD }}
                />
              </View>
            </View>
          )}
        </View>
      </View>
    </PressableScale>
  );
}

// Memoised: changing buddy or slot shouldn't redraw tiles whose props didn't change.
export default memo(Swatch);
