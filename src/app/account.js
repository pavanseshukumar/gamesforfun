import { router } from "expo-router";
import { useState } from "react";
import { Keyboard } from "react-native";

import { PrimaryButton } from "../components/Buttons";
import { toneFor } from "../components/onboarding/BuddyField";
import { CodeBody, EmailBody, useCodeStep, useEmailStep } from "../components/onboarding/authSteps";
import OnboardingScreen, { GrownUpCard } from "../components/onboarding/OnboardingScreen";
import { useGameStore } from "../store/useGameStore";
import { INK } from "../theme";

function EmailStep({ buddy, onSent }) {
  const form = useEmailStep({ onSent });
  return (
    <OnboardingScreen
      buddy={buddy}
      align="end"
      onBack={() => router.back()}
      footer={
        <PrimaryButton
          title={form.sending ? "Sending…" : "Send the code"}
          icon="paper-plane"
          onPress={form.submit}
          loading={form.sending}
          inverse={toneFor(buddy) !== INK}
        />
      }
    >
      <GrownUpCard buddy={buddy}>
        <EmailBody form={form} title="Save your stars" />
      </GrownUpCard>
    </OnboardingScreen>
  );
}

function CodeStep({ buddy, email, demoCode, onBack }) {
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
    <OnboardingScreen buddy={buddy} align="end" onBack={onBack}>
      <GrownUpCard buddy={buddy}>
        <CodeBody email={email} form={form} onChangeEmail={onBack} />
      </GrownUpCard>
    </OnboardingScreen>
  );
}

/** Sign in from Settings: the same email → code steps, then back where you were. */
export default function Account() {
  const buddy = useGameStore((s) => s.avatar);
  const [sent, setSent] = useState(null); // { email, demoCode }
  if (!sent) {
    return <EmailStep buddy={buddy} onSent={(email, demoCode) => setSent({ email, demoCode })} />;
  }
  return (
    <CodeStep
      buddy={buddy}
      email={sent.email}
      demoCode={sent.demoCode}
      onBack={() => {
        Keyboard.dismiss();
        setSent(null);
      }}
    />
  );
}
