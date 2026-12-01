import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { ScrollView, Text, View } from "react-native";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useGameStore } from "../store/useGameStore";
import { cardShadow, display, FONTS, INK } from "../theme";
import { IconButton } from "./Buttons";
import { MASCOTS } from "./Mascot";
import BuddyField, { toneFor } from "./onboarding/BuddyField";
import PressableScale from "./PressableScale";

/** The player's buddy and the text tone that reads on its colour (ink, or white on dark). */
export function useBuddyTone() {
  const avatar = useGameStore((s) => s.avatar);
  const buddy = MASCOTS[avatar] ? avatar : "mochi";
  return { buddy, tone: toneFor(buddy) };
}

/** Full-screen buddy colour field with the top safe area applied (tab screens use this). */
export function BuddyScreen({ children, lightTop = "22%" }) {
  const insets = useSafeAreaInsets();
  const { buddy } = useBuddyTone();
  return (
    <BuddyField buddy={buddy} lightTop={lightTop}>
      <View style={{ flex: 1, paddingTop: insets.top }}>{children}</View>
    </BuddyField>
  );
}

/**
 * A screen on the player's buddy colour, like Home: back button, a big title in
 * the buddy's tone, then content. Used by Profile, Trophies and Settings.
 */
export default function BuddyPage({ title, subtitle, right, hero, children }) {
  const insets = useSafeAreaInsets();
  const { buddy, tone } = useBuddyTone();
  return (
    <BuddyField buddy={buddy} lightTop="20%">
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + 8,
          paddingBottom: Math.max(insets.bottom, 16) + 32,
          paddingHorizontal: 20,
        }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View className="flex-row items-center justify-between">
          <IconButton icon="chevron-back" label="Back" onPress={() => router.back()} />
          {right ?? <View style={{ width: 48 }} />}
        </View>
        {hero}
        {title ? (
          <Animated.View entering={FadeIn.duration(300)} style={{ marginTop: 10 }}>
            <Text style={[display(44), { color: tone }]} accessibilityRole="header">
              {title}
            </Text>
            {subtitle ? (
              <Text
                style={{
                  fontFamily: FONTS.semi,
                  fontSize: 16,
                  lineHeight: 22,
                  color: tone,
                  opacity: 0.8,
                }}
              >
                {subtitle}
              </Text>
            ) : null}
          </Animated.View>
        ) : null}
        {children}
      </ScrollView>
    </BuddyField>
  );
}

/** A titled white card; `delay` staggers its entrance. */
export function Section({ title, delay = 0, children, padded = true }) {
  const { tone } = useBuddyTone();
  return (
    <Animated.View entering={FadeInDown.duration(320).delay(delay)} style={{ marginTop: 22 }}>
      {title ? (
        <Text
          className="mb-2 ml-1 font-body-black text-[15px]"
          style={{ color: tone, opacity: 0.85 }}
        >
          {title}
        </Text>
      ) : null}
      <View
        style={cardShadow}
        className={`overflow-hidden rounded-[28px] bg-white ${padded ? "p-4" : ""}`}
      >
        {children}
      </View>
    </Animated.View>
  );
}

/** One row in a Section list: icon chip, title + detail, and a trailing control. */
export function Row({ icon, color = INK, title, detail, right, onPress, danger, last }) {
  const body = (
    <View
      className="flex-row items-center px-4 py-3.5"
      style={last ? null : { borderBottomWidth: 1, borderBottomColor: "#F1EEF6" }}
    >
      <View
        className="h-11 w-11 items-center justify-center rounded-2xl"
        style={{ backgroundColor: danger ? "#FFE8E8" : `${color}1F` }}
      >
        <Ionicons name={icon} size={21} color={danger ? "#D93B3F" : color} />
      </View>
      <View className="ml-3 flex-1">
        <Text
          numberOfLines={1}
          className="font-body-bold text-base"
          style={{ color: danger ? "#C42B30" : INK }}
        >
          {title}
        </Text>
        {detail ? (
          <Text numberOfLines={2} className="font-body text-xs text-ink-mute">
            {detail}
          </Text>
        ) : null}
      </View>
      {right ?? (onPress ? <Ionicons name="chevron-forward" size={18} color="#8C8A9A" /> : null)}
    </View>
  );
  if (!onPress) return body;
  return (
    <PressableScale
      onPress={onPress}
      scaleTo={0.98}
      accessibilityRole="button"
      accessibilityLabel={detail ? `${title}. ${detail}` : title}
    >
      {body}
    </PressableScale>
  );
}
