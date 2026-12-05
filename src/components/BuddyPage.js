import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { ActivityIndicator, ScrollView, Text, View } from "react-native";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useGameStore } from "../store/useGameStore";
import { display, FONTS, INK } from "../theme";
import { accentOf } from "../games/buddies";
import { MASCOTS } from "./Mascot";
import BuddyField, { auraColour, toneFor } from "./onboarding/BuddyField";
import PressableScale from "./PressableScale";
import { StageButton } from "./stage/StageHud";
import useScrollTopOnFocus from "../lib/useScrollTopOnFocus";

/** Glass surfaces on the night field (shared by Profile, Trophies and Settings). */
export const GLASS = {
  backgroundColor: "rgba(255,255,255,0.07)",
  borderWidth: 1,
  borderColor: "rgba(255,255,255,0.1)",
};
export const GLASS_LINE = "rgba(255,255,255,0.08)";
export const MUTED = "rgba(255,255,255,0.6)";
export const GOLD = "#FFD84D";

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

/**
 * The player's buddy and its colours on the night shell: `tone` (text, white),
 * `aura` (the glow colour) and `accent` (gradient for the buddy's own buttons)
 * with `onAccent`, the text colour that reads on it.
 */
export function useBuddyTone() {
  const avatar = useGameStore((s) => s.avatar);
  return buddyTone(avatar);
}

/** The same colours for any buddy (the intro shows buddies before one is chosen). */
export function buddyTone(key) {
  const buddy = MASCOTS[key] ? key : "mochi";
  const m = accentOf(buddy);
  const aura = auraColour(buddy);
  const accent = luminance(m.base) < 90 ? [m.light, m.light] : [m.light, m.base];
  return {
    buddy,
    tone: toneFor(buddy),
    aura,
    accent,
    onAccent: luminance(accent[1]) > 150 ? INK : "#FFFFFF",
  };
}

/** Full-screen night field with the top safe area applied (tab screens use this). */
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
 * A shell page on the night field: glass back button, an optional hero, a big
 * white title, then content. Used by Profile, Trophies and Settings.
 */
export default function BuddyPage({ title, subtitle, right, hero, auraTop = "16%", children }) {
  const insets = useSafeAreaInsets();
  const { buddy } = useBuddyTone();
  const scroller = useScrollTopOnFocus();
  return (
    <BuddyField buddy={buddy} lightTop={auraTop}>
      <ScrollView
        ref={scroller}
        contentContainerStyle={{
          paddingTop: insets.top + 8,
          paddingBottom: Math.max(insets.bottom, 16) + 32,
          paddingHorizontal: 20,
        }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View className="flex-row items-center justify-between">
          <StageButton icon="chevron-back" label="Back" onPress={() => router.back()} />
          {right ?? <View style={{ width: 44 }} />}
        </View>
        {hero}
        {title ? (
          <Animated.View entering={FadeIn.duration(300)} style={{ marginTop: 10 }}>
            <Text style={[display(44), { color: "#FFFFFF" }]} accessibilityRole="header">
              {title}
            </Text>
            {subtitle ? (
              <Text style={{ fontFamily: FONTS.semi, fontSize: 16, lineHeight: 22, color: MUTED }}>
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

/** A small uppercase label above a group. */
export function Kicker({ children, style }) {
  return (
    <Text
      style={[
        {
          fontFamily: FONTS.black,
          fontSize: 12,
          letterSpacing: 1.4,
          color: "rgba(255,255,255,0.5)",
          textTransform: "uppercase",
          marginLeft: 4,
          marginBottom: 8,
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

/** A glass panel. */
export function Glass({ children, style, radius = 28, padded = true }) {
  return (
    <View
      style={[GLASS, { borderRadius: radius, overflow: "hidden", padding: padded ? 16 : 0 }, style]}
    >
      {children}
    </View>
  );
}

/**
 * A titled glass card; `delay` staggers its entrance. `gold` marks grown-up
 * content with a gold kicker and edge, like the onboarding's grown-up card.
 */
export function Section({ title, delay = 0, children, padded = true, gold = false }) {
  return (
    <Animated.View entering={FadeInDown.duration(320).delay(delay)} style={{ marginTop: 24 }}>
      {title ? <Kicker style={gold ? { color: GOLD } : null}>{title}</Kicker> : null}
      <Glass padded={padded} style={gold ? { borderColor: "rgba(255,216,77,0.3)" } : null}>
        {children}
      </Glass>
    </Animated.View>
  );
}

/** A rounded icon chip tinted with `color`. */
export function IconChip({ icon, color, size = 44 }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.36,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: `${color}2E`,
      }}
    >
      <Ionicons name={icon} size={size * 0.48} color={color} />
    </View>
  );
}

/** One row in a Section list: icon chip, title + detail, and a trailing control. */
export function Row({ icon, color = "#FFFFFF", title, detail, right, onPress, danger, last }) {
  const tint = danger ? "#FF6B6F" : color;
  const body = (
    <View
      className="flex-row items-center px-4 py-3.5"
      style={last ? null : { borderBottomWidth: 1, borderBottomColor: GLASS_LINE }}
    >
      <IconChip icon={icon} color={tint} />
      <View className="ml-3 flex-1">
        <Text
          numberOfLines={1}
          className="font-body-bold text-base"
          style={{ color: danger ? "#FF8A8D" : "#FFFFFF" }}
        >
          {title}
        </Text>
        {detail ? (
          <Text numberOfLines={2} className="font-body text-xs" style={{ color: MUTED }}>
            {detail}
          </Text>
        ) : null}
      </View>
      {right ??
        (onPress ? (
          <Ionicons name="chevron-forward" size={18} color="rgba(255,255,255,0.4)" />
        ) : null)}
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

/** The player's main button on a shell page: a pill in the buddy's own colours. */
export function BuddyButton({
  title,
  icon,
  onPress,
  style,
  buddy,
  loading = false,
  disabled = false,
}) {
  const mine = useBuddyTone();
  const { accent, onAccent, aura } = buddy ? buddyTone(buddy) : mine;
  const off = disabled || loading;
  return (
    <PressableScale
      onPress={onPress}
      disabled={off}
      hapticFeedback={!off}
      accessibilityRole="button"
      accessibilityState={{ disabled: off, busy: loading }}
      style={style}
    >
      <View
        style={{
          opacity: disabled && !loading ? 0.4 : 1,
          borderRadius: 28,
          shadowColor: aura,
          shadowOpacity: 0.5,
          shadowRadius: 14,
          shadowOffset: { width: 0, height: 4 },
          elevation: 8,
        }}
      >
        <LinearGradient
          colors={accent}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            height: 56,
            borderRadius: 28,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            paddingHorizontal: 24,
          }}
        >
          {loading ? (
            <ActivityIndicator color={onAccent} style={{ marginRight: 10 }} />
          ) : icon ? (
            <Ionicons name={icon} size={20} color={onAccent} style={{ marginRight: 8 }} />
          ) : null}
          <Text className="font-body-black text-lg" style={{ color: onAccent }}>
            {title}
          </Text>
        </LinearGradient>
      </View>
    </PressableScale>
  );
}

/**
 * A glass segmented control. `options` are `{ id, label, icon? }`; the chosen
 * one is a frosted glass pill (as on Dress up's Hats / Faces / Neck). Inline radii so the pills stay round on every platform.
 */
export function Segmented({ options, value, onChange, role = "tab" }) {
  return (
    <View style={[GLASS, { flexDirection: "row", padding: 5, borderRadius: 999 }]}>
      {options.map((o) => {
        const on = o.id === value;
        return (
          <PressableScale
            key={o.id}
            onPress={() => onChange(o.id)}
            style={{ flex: 1 }}
            accessibilityRole={role}
            accessibilityState={{ selected: on }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                paddingVertical: 10,
              }}
            >
              {/* The chosen pill is its own layer, mounted only when chosen: Android
                  drops the corner radius when a view gains a background later. */}
              {on && (
                <View
                  style={{
                    position: "absolute",
                    top: 0,
                    bottom: 0,
                    left: 0,
                    right: 0,
                    borderRadius: 999,
                    backgroundColor: "rgba(255,255,255,0.16)",
                    borderWidth: 1,
                    borderColor: "rgba(255,255,255,0.3)",
                  }}
                />
              )}
              {o.icon ? (
                <Ionicons
                  name={o.icon}
                  size={16}
                  color={on ? "#FFFFFF" : "rgba(255,255,255,0.65)"}
                  style={{ marginRight: 6 }}
                />
              ) : null}
              <Text
                className="font-body-bold text-sm"
                style={{ color: on ? "#FFFFFF" : "rgba(255,255,255,0.65)" }}
              >
                {o.label}
              </Text>
            </View>
          </PressableScale>
        );
      })}
    </View>
  );
}
