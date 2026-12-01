import { Ionicons } from "@expo/vector-icons";
import {
  Keyboard,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import useKeyboardVisible from "../../lib/useKeyboardVisible";
import { cardShadow, display, INK } from "../../theme";
import { IconButton } from "../Buttons";
import GradientScreen from "../GradientScreen";
import Mascot from "../Mascot";
import BuddyField, { toneFor } from "./BuddyField";

// The child's own steps. Saving with an email is a separate grown-up task, so it has no bar.
export const STEP_COUNT = 2; // buddy, name
const STEP_LABELS = ["Pick your buddy", "Your name"];

/** Three slim bars that fill as the player moves through first-run setup. */
export function Steps({ step, tone = INK }) {
  return (
    <View
      className="flex-row"
      style={{ gap: 6 }}
      accessibilityRole="progressbar"
      accessibilityLabel={`Step ${step + 1} of ${STEP_COUNT}: ${STEP_LABELS[step]}`}
    >
      {STEP_LABELS.map((label, i) => (
        <View
          key={label}
          style={{
            width: i === step ? 30 : 18,
            height: 6,
            borderRadius: 3,
            backgroundColor: tone,
            opacity: i <= step ? 1 : 0.22,
          }}
        />
      ))}
    </View>
  );
}

/** The PLAYZO wordmark, set small in the screen's tone. */
export function Wordmark({ tone = INK, size = 20 }) {
  return (
    <Text accessibilityRole="header" style={[display(size), { color: tone, letterSpacing: 1.5 }]}>
      PLAYZO
    </Text>
  );
}

export function Heading({ children, size = 40, tone = INK, align = "center" }) {
  return <Text style={[display(size), { textAlign: align, color: tone }]}>{children}</Text>;
}

export function Lede({ children, tone = INK, align = "center" }) {
  return (
    <Text
      className="mt-1 font-body-semi text-base leading-6"
      style={{ textAlign: align, color: tone, opacity: 0.78 }}
    >
      {children}
    </Text>
  );
}

/**
 * Rounded text field with a leading icon. `inset` is the tinted version used
 * inside a white card; the default is a white pill that sits on a colour field.
 */
export function Field({ icon, error, inset = false, children }) {
  return (
    <View className="w-full">
      <View
        className="w-full flex-row items-center rounded-full px-5"
        style={[
          { backgroundColor: inset ? "#F4F2FA" : "#FFFFFF" },
          { borderWidth: 2, borderColor: error ? "#D93B3F" : "transparent" },
          inset ? null : cardShadow,
        ]}
      >
        <Ionicons name={icon} size={18} color={error ? "#D93B3F" : INK} />
        {children}
      </View>
      {error ? (
        <Text
          className="ml-5 mt-2 font-body-semi text-sm text-[#B42328]"
          accessibilityLiveRegion="polite"
        >
          {error}
        </Text>
      ) : null}
    </View>
  );
}

/**
 * White card for grown-up tasks (email, code). The player's buddy peeks over its
 * top edge, so the card still feels like part of their world.
 */
export function GrownUpCard({ buddy, children }) {
  // The buddy grows into the field on tall phones, so the space above the card is theirs.
  const { height } = useWindowDimensions();
  const keyboard = useKeyboardVisible();
  // While typing, the buddy steps back so the field and its button stay in view.
  const size = keyboard ? 96 : Math.round(Math.max(116, Math.min(200, height * 0.2)));
  return (
    <View style={{ width: "100%", maxWidth: 440, alignSelf: "center" }}>
      <View style={{ alignItems: "center", marginBottom: -Math.round(size * 0.25), zIndex: 2 }}>
        <Mascot variant={buddy} size={size} mood="happy" />
      </View>
      <View style={cardShadow} className="rounded-[32px] bg-white px-6 pb-6 pt-9">
        {children}
      </View>
    </View>
  );
}

/**
 * Shell for every first-run step: header row (back or wordmark, step bars),
 * scrollable content and the main action pinned to the bottom. The column rides
 * up with the keyboard so a field and its button stay visible. Sits on the
 * player's buddy colour (`buddy`), or on a theme gradient when none is given.
 */
export default function OnboardingScreen({
  step = null,
  onBack,
  buddy,
  theme = "settings",
  children,
  footer,
  align = "center", // "center" | "start" | "end" (end: content sits just above the actions)
}) {
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardVisible();
  const tone = buddy ? toneFor(buddy) : INK;

  const back = () => {
    Keyboard.dismiss();
    onBack?.();
  };

  const body = (
    <View style={{ flex: 1, paddingTop: insets.top }}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <View className="h-16 flex-row items-center justify-between px-5">
          {onBack ? (
            <IconButton icon="chevron-back" label="Back" onPress={back} size={44} />
          ) : (
            <Wordmark tone={tone} />
          )}
          {step != null ? <Steps step={step} tone={tone} /> : null}
        </View>

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ flexGrow: 1 }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        >
          {/* Tapping anywhere outside a field puts the keyboard away. */}
          <Pressable
            onPress={Keyboard.dismiss}
            accessible={false}
            style={{
              flexGrow: 1,
              justifyContent:
                align === "end" ? "flex-end" : align === "start" ? "flex-start" : "center",
              paddingHorizontal: 24,
              paddingTop: 12,
              // With no footer the content is the last thing on screen: keep it off the edge.
              paddingBottom: footer ? 12 : Math.max(insets.bottom, 12) + 12,
            }}
          >
            {children}
          </Pressable>
        </ScrollView>

        {footer ? (
          <View
            className="px-6 pt-2"
            style={{ paddingBottom: keyboard ? 12 : Math.max(insets.bottom, 12) + 8 }}
          >
            {footer}
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </View>
  );

  if (!buddy) {
    return (
      <GradientScreen theme={theme} edges={[]}>
        {body}
      </GradientScreen>
    );
  }
  // The pool of light sits behind whatever the buddy is standing on.
  return (
    <BuddyField buddy={buddy} lightTop={align === "end" ? "58%" : undefined}>
      {body}
    </BuddyField>
  );
}
