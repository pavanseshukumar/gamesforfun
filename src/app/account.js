import { router } from "expo-router";
import { useState } from "react";
import { Keyboard } from "react-native";

import { BuddyButton } from "../components/BuddyPage";
import { CodeBody, EmailBody, useCodeStep, useEmailStep } from "../components/onboarding/authSteps";
import OnboardingScreen, { GrownUpCard } from "../components/onboarding/OnboardingScreen";
import useOutfit from "../games/useOutfit";
import { useGameStore } from "../store/useGameStore";

function EmailStep({ buddy, outfit, onSent }) {
  const form = useEmailStep({ onSent });
  return (
    <OnboardingScreen
      buddy={buddy}
      onBack={() => router.back()}
      footer={
        <BuddyButton
          buddy={buddy}
          title={form.sending ? "Sending…" : "Send the code"}
          icon="paper-plane"
          onPress={form.submit}
          loading={form.sending}
        />
      }
    >
      <GrownUpCard buddy={buddy} outfit={outfit}>
        <EmailBody form={form} title="Save your stars" />
      </GrownUpCard>
    </OnboardingScreen>
  );
}

function CodeStep({ buddy, outfit, email, demoCode, onBack }) {
  const setAccount = useGameStore((s) => s.setAccount);
  const form = useCodeStep({
    email,
    demoCode,
    onVerified: (account) => {
      setAccount(account);
      router.back();
    },
  });
  return (
    <OnboardingScreen buddy={buddy} onBack={onBack}>
      <GrownUpCard buddy={buddy} outfit={outfit}>
        <CodeBody email={email} form={form} onChangeEmail={onBack} />
      </GrownUpCard>
    </OnboardingScreen>
  );
}

/** Sign in from Settings: the same email → code steps, then back where you were. */
export default function Account() {
  const buddy = useGameStore((s) => s.avatar);
  const { outfit } = useOutfit(); // here the player is signing in later: their buddy is dressed
  const [sent, setSent] = useState(null); // { email, demoCode }
  if (!sent) {
    return (
      <EmailStep
        buddy={buddy}
        outfit={outfit}
        onSent={(email, demoCode) => setSent({ email, demoCode })}
      />
    );
  }
  return (
    <CodeStep
      buddy={buddy}
      outfit={outfit}
      email={sent.email}
      demoCode={sent.demoCode}
      onBack={() => {
        Keyboard.dismiss();
        setSent(null);
      }}
    />
  );
}
