import { router } from "expo-router";
import { useState } from "react";
import { Keyboard, TextInput, View } from "react-native";
import Animated, { FadeIn, LinearTransition } from "react-native-reanimated";

import { BuddyButton } from "../../components/BuddyPage";
import Mascot, { MASCOTS } from "../../components/Mascot";
import { auraColour, introPose, toneFor } from "../../components/onboarding/BuddyField";
import OnboardingScreen, {
  Field,
  Heading,
  INPUT,
  Lede,
} from "../../components/onboarding/OnboardingScreen";
import { Stand } from "../../components/Podium";
import { nameFromEmail } from "../../lib/auth";
import { haptic } from "../../lib/haptics";
import { sfx } from "../../lib/sound";
import useKeyboardVisible from "../../lib/useKeyboardVisible";
import { useGameStore } from "../../store/useGameStore";

/** Step 2: the buddy asks the child's name. */
export default function YourName() {
  const keyboard = useKeyboardVisible();
  const avatar = useGameStore((s) => s.avatar);
  const account = useGameStore((s) => s.account);
  const storedName = useGameStore((s) => s.name);
  const setStoredName = useGameStore((s) => s.setName);
  const setOnboarded = useGameStore((s) => s.setOnboarded);
  const [name, setName] = useState(() =>
    storedName && storedName !== "Player" ? storedName : nameFromEmail(account?.email),
  );

  const buddy = MASCOTS[avatar] ? avatar : "mochi";
  const tone = toneFor(buddy);
  const trimmed = name.trim();

  const next = () => {
    Keyboard.dismiss();
    setStoredName(trimmed || "Player");
    if (account) {
      // Already signed in (returning grown-up): nothing left to set up.
      haptic.success();
      sfx("levelup");
      setOnboarded(true);
      return;
    }
    router.push("/onboarding/sign-in");
  };

  return (
    <OnboardingScreen
      step={1}
      buddy={buddy}
      onBack={() => router.back()}
      footer={
        <BuddyButton
          buddy={buddy}
          title={trimmed ? `I'm ${trimmed}!` : "Next"}
          icon="arrow-forward"
          onPress={next}
        />
      }
    >
      <View style={{ alignItems: "center" }}>
        <Animated.View layout={LinearTransition.duration(220)}>
          <Stand size={keyboard ? 96 : 168} colour={auraColour(buddy)} id="name">
            <Mascot variant={buddy} size={keyboard ? 96 : 168} {...introPose(buddy)} bob={false} />
          </Stand>
        </Animated.View>
        <Animated.View entering={FadeIn.duration(260)} style={{ marginTop: 14 }}>
          <Heading tone={tone}>What&apos;s your name?</Heading>
          {!keyboard && (
            <Lede tone={tone}>{MASCOTS[buddy].name} can&apos;t wait to play with you.</Lede>
          )}
        </Animated.View>
        <View style={{ width: "100%", maxWidth: 440, marginTop: 22 }}>
          <Field icon="person-outline">
            <TextInput
              value={name}
              onChangeText={(t) => setName(t.slice(0, 14))}
              placeholder="Type your name"
              placeholderTextColor={INPUT.placeholder}
              maxLength={14}
              autoCapitalize="words"
              autoCorrect={false}
              autoComplete="given-name"
              textContentType="givenName"
              returnKeyType="next"
              onSubmitEditing={next}
              accessibilityLabel="Your name"
              className="ml-3 flex-1 py-4 font-body-bold text-lg"
              style={{ outlineStyle: "none", color: INPUT.color }}
            />
          </Field>
        </View>
      </View>
    </OnboardingScreen>
  );
}
