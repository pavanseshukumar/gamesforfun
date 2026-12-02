import { Ionicons } from "@expo/vector-icons";
import { Text, View } from "react-native";

import { EMPTY_OUTFIT, needText } from "../../games/wardrobe";
import { INK } from "../../theme";
import Mascot from "../Mascot";
import PressableScale from "../PressableScale";

const GOLD = "#FFD84D";

// Where each slot is worn on the buddy's 200×220 drawing: the swatch zooms in there.
const FOCUS = { hat: 62, face: 108, neck: 176 };
// Buddy width as a multiple of the swatch window (hats are tall, so they zoom in less).
const ZOOM = { hat: 1.3, face: 1.6, neck: 1.6 };

/**
 * One wardrobe swatch: a close-up of the buddy wearing the item, its name,
 * and either "Wearing" or what unlocks it. `accent` (the buddy's glow) rings
 * the worn one.
 */
export default function Swatch({
  item,
  slot,
  avatar,
  width,
  worn,
  unlocked,
  progress,
  onPress,
  accent = "#FFFFFF",
}) {
  const outfit = item ? { ...EMPTY_OUTFIT, [slot]: item.id } : EMPTY_OUTFIT;
  const win = width - 12;
  const size = win * ZOOM[slot];
  const k = size / 200;
  return (
    <PressableScale
      onPress={onPress}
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
          padding: 4,
          borderWidth: worn ? 2.5 : 1,
          borderColor: worn ? accent : "rgba(255,255,255,0.08)",
          backgroundColor: worn
            ? "rgba(255,255,255,0.13)"
            : unlocked
              ? "rgba(255,255,255,0.07)"
              : "rgba(255,255,255,0.03)",
        }}
      >
        <View
          style={{
            width: win - 6,
            height: win - 6,
            borderRadius: 18,
            overflow: "hidden",
          }}
        >
          <View
            style={{
              position: "absolute",
              left: (win - 6) / 2 - 100 * k,
              top: (win - 6) / 2 - FOCUS[slot] * k,
              opacity: unlocked ? 1 : 0.35,
            }}
          >
            <Mascot variant={avatar} size={size} animated={false} outfit={outfit} />
          </View>
          {!item && (
            <View className="absolute inset-0 items-center justify-center">
              <View
                className="h-10 w-10 items-center justify-center rounded-full"
                style={{ backgroundColor: "rgba(255,255,255,0.16)" }}
              >
                <Ionicons name="close" size={22} color="#FFFFFF" />
              </View>
            </View>
          )}
          {(worn || !unlocked) && (
            <View
              className="absolute right-1.5 top-1.5 h-7 w-7 items-center justify-center rounded-full"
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
