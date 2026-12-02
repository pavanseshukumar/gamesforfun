import { useEffect, useRef, useState } from "react";
import { Platform, Pressable, Text, TextInput, View } from "react-native";

const ERROR = "#FF8A8D";

/**
 * One-time-code boxes that share the width they are given. A single real
 * TextInput sits invisibly on top, so paste and the OS's "fill code from
 * email/SMS" suggestion both just work.
 */
export default function CodeInput({
  length = 6,
  value,
  onChange,
  error = false,
  disabled = false,
  focusSignal = 0,
}) {
  const input = useRef(null);
  const [focused, setFocused] = useState(false);
  // Pull focus back (after a wrong code or a resend) whenever the signal ticks.
  useEffect(() => {
    if (focusSignal) input.current?.focus();
  }, [focusSignal]);

  const active = Math.min(value.length, length - 1);

  return (
    <Pressable onPress={() => input.current?.focus()} accessible={false}>
      <View className="flex-row" style={{ gap: 8 }}>
        {Array.from({ length }, (_, i) => {
          const digit = value[i] ?? "";
          const isActive = focused && i === active && !disabled;
          return (
            <View
              key={i}
              style={{
                flex: 1,
                maxWidth: 54,
                height: 58,
                borderRadius: 16,
                backgroundColor: digit ? "rgba(255,255,255,0.16)" : "rgba(255,255,255,0.07)",
                borderWidth: 1.5,
                borderColor: error
                  ? ERROR
                  : isActive
                    ? "#FFD84D"
                    : digit
                      ? "rgba(255,255,255,0.3)"
                      : "rgba(255,255,255,0.12)",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text className="font-body-black text-[26px] text-white">{digit}</Text>
            </View>
          );
        })}
      </View>
      <TextInput
        ref={input}
        value={value}
        onChangeText={(t) => onChange(t.replace(/\D/g, "").slice(0, length))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        editable={!disabled}
        keyboardType="number-pad"
        inputMode="numeric"
        textContentType="oneTimeCode"
        autoComplete={Platform.OS === "android" ? "sms-otp" : "one-time-code"}
        maxLength={length}
        caretHidden
        autoFocus
        accessibilityLabel={`${length}-digit code`}
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          opacity: 0.011,
          color: "transparent",
          fontSize: 1,
          outlineStyle: "none",
        }}
      />
    </Pressable>
  );
}
