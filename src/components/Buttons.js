import { Ionicons } from "@expo/vector-icons";
import { ActivityIndicator, Text, View } from "react-native";

import { cardShadow, INK } from "../theme";
import PressableScale from "./PressableScale";

/** White circular icon button with an optional count badge. */
export function IconButton({ icon, onPress, badge, label, size = 48, children }) {
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={label}>
      <View
        style={[
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: "#FFFFFF",
            alignItems: "center",
            justifyContent: "center",
            overflow: "visible",
          },
          cardShadow,
        ]}
      >
        {children ?? <Ionicons name={icon} size={size * 0.44} color={INK} />}
        {badge ? (
          <View
            style={{
              position: "absolute",
              top: -2,
              left: -2,
              minWidth: 20,
              height: 20,
              borderRadius: 10,
              backgroundColor: INK,
              alignItems: "center",
              justifyContent: "center",
              paddingHorizontal: 5,
              borderWidth: 2,
              borderColor: "#FFFFFF",
            }}
          >
            <Text className="font-body-black text-[11px] text-white">{badge}</Text>
          </View>
        ) : null}
      </View>
    </PressableScale>
  );
}

/** Big black pill: the primary action everywhere. */
export function PrimaryButton({
  title,
  onPress,
  icon,
  style,
  disabled = false,
  loading = false,
  inverse = false,
}) {
  const off = disabled || loading;
  // inverse: a white pill with ink text, for dark colour fields.
  const fg = inverse ? INK : "#fff";
  return (
    <PressableScale
      onPress={onPress}
      style={style}
      disabled={off}
      hapticFeedback={!off}
      accessibilityRole="button"
      accessibilityState={{ disabled: off, busy: loading }}
    >
      <View
        className="flex-row items-center justify-center rounded-full px-7 py-4"
        style={{
          backgroundColor: inverse ? "#FFFFFF" : INK,
          opacity: disabled && !loading ? 0.35 : 1,
        }}
      >
        {loading ? (
          <ActivityIndicator color={fg} style={{ marginRight: 10 }} />
        ) : icon ? (
          <Ionicons name={icon} size={18} color={fg} style={{ marginRight: 8 }} />
        ) : null}
        <Text className="font-body-bold text-base" style={{ color: fg }}>
          {title}
        </Text>
      </View>
    </PressableScale>
  );
}

/** White pill with ink text: the friendly second choice next to a PrimaryButton. */
export function SoftButton({ title, onPress, icon, style, disabled = false }) {
  return (
    <PressableScale
      onPress={onPress}
      style={style}
      disabled={disabled}
      hapticFeedback={!disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
    >
      <View
        className="flex-row items-center justify-center rounded-full bg-white px-7 py-4"
        style={[cardShadow, { opacity: disabled ? 0.5 : 1 }]}
      >
        {icon ? <Ionicons name={icon} size={18} color={INK} style={{ marginRight: 8 }} /> : null}
        <Text className="font-body-bold text-base text-ink">{title}</Text>
      </View>
    </PressableScale>
  );
}

/** Plain text action, for "Resend code", "Change email" and the like. */
export function TextButton({ title, onPress, disabled = false, style, color }) {
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      hapticFeedback={!disabled}
      scaleTo={0.97}
      style={style}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
    >
      <Text
        className={`min-h-[44px] px-3 py-2.5 text-center font-body-bold text-base ${disabled ? "text-ink-mute" : "text-ink"}`}
        style={color ? { color, opacity: disabled ? 0.45 : 1 } : null}
      >
        {title}
      </Text>
    </PressableScale>
  );
}

/** Outlined pill for secondary actions. */
export function GhostButton({ title, onPress, style }) {
  return (
    <PressableScale onPress={onPress} style={style} accessibilityRole="button">
      <View className="items-center rounded-full border-2 border-ink px-7 py-[14px]">
        <Text className="font-body-bold text-base text-ink">{title}</Text>
      </View>
    </PressableScale>
  );
}
