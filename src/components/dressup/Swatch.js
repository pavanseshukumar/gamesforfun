import { Ionicons } from "@expo/vector-icons";
import { Text, View } from "react-native";

import { EMPTY_OUTFIT, needText } from "../../games/wardrobe";
import { INK } from "../../theme";
import Mascot from "../Mascot";
import PressableScale from "../PressableScale";

// Where each slot is worn on the buddy's 200×220 drawing: the swatch zooms in there.
const FOCUS = { hat: 62, face: 108, neck: 176 };
// Buddy width as a multiple of the swatch window (hats are tall, so they zoom in less).
const ZOOM = { hat: 1.3, face: 1.6, neck: 1.6 };

/**
 * One wardrobe swatch: a close-up of the buddy wearing the item, its name,
 * and either "Wearing" or what unlocks it.
 */
export default function Swatch({ item, slot, avatar, width, worn, unlocked, progress, onPress }) {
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
          borderWidth: 3,
          borderColor: worn ? INK : "transparent",
          backgroundColor: "#FFFFFF",
        }}
      >
        <View
          style={{
            width: win - 6,
            height: win - 6,
            borderRadius: 18,
            overflow: "hidden",
            backgroundColor: unlocked ? "#F3EEFB" : "#EDEAF2",
          }}
        >
          <View
            style={{
              position: "absolute",
              left: (win - 6) / 2 - 100 * k,
              top: (win - 6) / 2 - FOCUS[slot] * k,
              opacity: unlocked ? 1 : 0.4,
            }}
          >
            <Mascot variant={avatar} size={size} animated={false} outfit={outfit} />
          </View>
          {!item && (
            <View className="absolute inset-0 items-center justify-center">
              <View className="h-10 w-10 items-center justify-center rounded-full bg-white">
                <Ionicons name="close" size={22} color={INK} />
              </View>
            </View>
          )}
          {(worn || !unlocked) && (
            <View className="absolute right-1.5 top-1.5 h-7 w-7 items-center justify-center rounded-full bg-ink">
              <Ionicons
                name={worn ? "checkmark" : "lock-closed"}
                size={worn ? 16 : 13}
                color="#FFFFFF"
              />
            </View>
          )}
        </View>
        <View className="items-center px-1 pb-1 pt-1.5">
          <Text numberOfLines={1} className="font-body-black text-xs text-ink">
            {item ? item.name : "None"}
          </Text>
          {unlocked ? (
            <Text className="font-body-semi text-[11px] text-ink-mute">
              {worn ? "Wearing" : "Tap to wear"}
            </Text>
          ) : (
            <View className="w-full items-center">
              <Text numberOfLines={1} className="font-body-bold text-[11px] text-ink-soft">
                {needText(item.need)}
              </Text>
              <View className="mt-0.5 h-1.5 w-4/5 overflow-hidden rounded-full bg-[#F1EEF6]">
                <View
                  className="h-full rounded-full bg-[#8A5CFF]"
                  style={{ width: `${Math.round(progress * 100)}%` }}
                />
              </View>
            </View>
          )}
        </View>
      </View>
    </PressableScale>
  );
}
