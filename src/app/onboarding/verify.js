import { router, useLocalSearchParams } from "expo-router";

import { MASCOTS } from "../../components/Mascot";
import { CodeBody, useCodeStep } from "../../components/onboarding/authSteps";
import { introPose } from "../../components/onboarding/BuddyField";
import OnboardingScreen, { GrownUpCard } from "../../components/onboarding/OnboardingScreen";
import { haptic } from "../../lib/haptics";
import { sfx } from "../../lib/sound";
import { useGameStore } from "../../store/useGameStore";

/** Step 3, part two: type (or auto-fill) the emailed code. */
export default function Verify() {
  const { email = "", demo, mode, buddy: shown } = useLocalSearchParams();
  const storedAvatar = useGameStore((s) => s.avatar);
  const avatar = MASCOTS[shown] ? shown : storedAvatar;
  const setAccount = useGameStore((s) => s.setAccount);
  const setOnboarded = useGameStore((s) => s.setOnboarded);

  const form = useCodeStep({
    email,
    demoCode: demo ?? null,
    onVerified: (account) => {
      setAccount(account);
      if (mode === "back") {
        // Returning grown-up: back to the start, so the child still picks a buddy.
        router.dismissTo("/onboarding");
        return;
      }
      sfx("levelup");
      haptic.success();
      setOnboarded(true);
    },
  });

  return (
    <OnboardingScreen buddy={avatar} align="end" onBack={() => router.back()}>
      <GrownUpCard buddy={avatar} bob={false} {...introPose(avatar)}>
        <CodeBody email={email} form={form} onChangeEmail={() => router.back()} />
      </GrownUpCard>
    </OnboardingScreen>
  );
}
