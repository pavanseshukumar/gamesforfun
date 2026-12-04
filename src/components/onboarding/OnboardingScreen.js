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
import { display, FONTS, INK } from "../../theme";
import { GLASS, GOLD, MUTED } from "../BuddyPage";
import GradientScreen from "../GradientScreen";
import Mascot from "../Mascot";
import { Stand } from "../Podium";
import { StageButton } from "../stage/StageHud";
import BuddyField, { auraColour, toneFor } from "./BuddyField";

export const ERROR = "#FF8A8D";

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
            backgroundColor: i === step ? GOLD : tone,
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
      PLAYZO<Text style={{ color: GOLD }}>.</Text>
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
      style={{ textAlign: align, color: tone === INK ? INK : MUTED }}
    >
      {children}
    </Text>
  );
}

/** Glass text field with a leading icon (`inset`: for inside a glass card). */
export function Field({ icon, error, inset = false, children }) {
  return (
    <View className="w-full">
      <View
        className="w-full flex-row items-center px-5"
        style={{
          borderRadius: 999,
          backgroundColor: inset ? "rgba(255,255,255,0.1)" : "rgba(255,255,255,0.12)",
          borderWidth: 1.5,
          borderColor: error ? ERROR : "rgba(255,255,255,0.18)",
        }}
      >
        <Ionicons name={icon} size={18} color={error ? ERROR : "rgba(255,255,255,0.7)"} />
        {children}
      </View>
      {error ? (
        <Text
          className="ml-5 mt-2 font-body-semi text-sm"
          style={{ color: ERROR }}
          accessibilityLiveRegion="polite"
        >
          {error}
        </Text>
      ) : null}
    </View>
  );
}

/** Text colours for a TextInput on the night field. */
export const INPUT = { color: "#FFFFFF", placeholder: "rgba(255,255,255,0.42)" };

/** The small gold "For a grown-up" tag at the top of a GrownUpCard. */
export function GrownUpTag() {
  return (
    <View
      className="flex-row items-center self-start rounded-full px-3 py-1"
      style={{
        backgroundColor: "rgba(255,216,77,0.14)",
        borderWidth: 1,
        borderColor: "rgba(255,216,77,0.3)",
      }}
    >
      <Ionicons name="people" size={13} color={GOLD} />
      <Text
        style={{
          marginLeft: 6,
          fontFamily: FONTS.black,
          fontSize: 11,
          letterSpacing: 1.2,
          color: GOLD,
          textTransform: "uppercase",
        }}
      >
        For a grown-up
      </Text>
    </View>
  );
}

/**
 * Glass card for grown-up tasks (email, code). The player's buddy (in their
 * outfit, when given) stands on a lit podium above it, like the shell's other
 * open screens, so the card still feels like part of their world.
 */
export function GrownUpCard({ buddy, outfit, bob = true, pose, mood = "happy", children }) {
  // The buddy grows into the field on tall phones, so the space above the card is theirs.
  const { height } = useWindowDimensions();
  const keyboard = useKeyboardVisible();
  // While typing, the buddy steps back so the field and its button stay in view.
  const size = keyboard ? 84 : Math.round(Math.max(104, Math.min(170, height * 0.17)));
  return (
    <View style={{ width: "100%", maxWidth: 440, alignSelf: "center" }}>
      <View style={{ alignItems: "center", marginBottom: 10 }}>
        <Stand size={size} colour={auraColour(buddy)} id="grown-up">
          <Mascot variant={buddy} size={size} mood={mood} pose={pose} outfit={outfit} bob={bob} />
        </Stand>
      </View>
      <View
        style={[
          GLASS,
          { borderRadius: 32, paddingHorizontal: 22, paddingBottom: 22, paddingTop: 20 },
        ]}
      >
        <GrownUpTag />
        <View style={{ marginTop: 10 }}>{children}</View>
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
            <StageButton icon="chevron-back" label="Back" onPress={back} />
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
