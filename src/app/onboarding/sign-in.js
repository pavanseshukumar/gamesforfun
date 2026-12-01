import { router, useLocalSearchParams } from "expo-router";
import { Text, View } from "react-native";

import { PrimaryButton, TextButton } from "../../components/Buttons";
import { MASCOTS } from "../../components/Mascot";
import { toneFor } from "../../components/onboarding/BuddyField";
import { EmailBody, useEmailStep } from "../../components/onboarding/authSteps";
import OnboardingScreen, { GrownUpCard } from "../../components/onboarding/OnboardingScreen";
import { haptic } from "../../lib/haptics";
import { sfx } from "../../lib/sound";
import { useGameStore } from "../../store/useGameStore";
import { INK } from "../../theme";

/**
 * Step 3: a grown-up saves the stars with an email code, or the child carries
 * on as a guest. `mode=back` is the returning-account path from the first screen.
 */
export default function SignIn() {
  const { mode, buddy: shown } = useLocalSearchParams();
  const returning = mode === "back";
  const storedAvatar = useGameStore((s) => s.avatar);
  // From the picker, keep the buddy that was on screen so the move is seamless.
  const avatar = MASCOTS[shown] ? shown : storedAvatar;
  const name = useGameStore((s) => s.name);
  const setOnboarded = useGameStore((s) => s.setOnboarded);
  const tone = toneFor(avatar);

  const form = useEmailStep({
    onSent: (email, demoCode) =>
      router.push({
        pathname: "/onboarding/verify",
        params: {
          email,
          ...(demoCode ? { demo: demoCode } : {}),
          ...(returning ? { mode, buddy: avatar } : {}),
        },
      }),
  });

  const playAsGuest = () => {
    haptic.success();
    sfx("levelup");
    setOnboarded(true);
  };

  const who = name && name !== "Player" ? `${name}'s` : "your";

  return (
    <OnboardingScreen
      buddy={avatar}
      align="end"
      onBack={() => router.back()}
      footer={
        <View>
          <PrimaryButton
            title={form.sending ? "Sending…" : "Send the code"}
            icon="paper-plane"
            onPress={form.submit}
            loading={form.sending}
            inverse={tone !== INK}
          />
          {returning ? null : (
            <>
              <TextButton
                title="Play as a guest"
                color={tone}
                onPress={playAsGuest}
                disabled={form.sending}
                style={{ marginTop: 4 }}
              />
              <Text
                className="text-center font-body text-xs"
                style={{ color: tone, opacity: 0.75 }}
              >
                Guests keep their stars on this phone only.
              </Text>
            </>
          )}
        </View>
      }
    >
      <GrownUpCard buddy={avatar}>
        <EmailBody form={form} title={returning ? "Welcome back" : `Save ${who} stars`} />
      </GrownUpCard>
    </OnboardingScreen>
  );
}
