import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { Keyboard, Text, TextInput, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";

import {
  CODE_LENGTH,
  DEMO_MODE,
  isValidEmail,
  normalizeEmail,
  requestCode,
  RESEND_SECONDS,
  verifyCode,
} from "../../lib/auth";
import { haptic } from "../../lib/haptics";
import { sfx } from "../../lib/sound";
import { display } from "../../theme";
import { TextButton } from "../Buttons";
import PressableScale from "../PressableScale";
import CodeInput from "./CodeInput";
import { Field } from "./OnboardingScreen";

/** State for the "enter your email" step. `onSent(email, demoCode)` fires once a code is out. */
export function useEmailStep({ initialEmail = "", onSent }) {
  const [email, setEmail] = useState(initialEmail);
  const [error, setError] = useState(null);
  const [sending, setSending] = useState(false);
  const valid = isValidEmail(email);

  const submit = async () => {
    if (sending) return;
    if (!valid) {
      setError("Enter an email like name@gmail.com.");
      haptic.error();
      return;
    }
    Keyboard.dismiss();
    setSending(true);
    setError(null);
    const res = await requestCode(email);
    setSending(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    onSent(normalizeEmail(email), res.demoCode ?? null);
  };

  return {
    email,
    setEmail: (t) => {
      setEmail(t);
      if (error) setError(null);
    },
    error,
    sending,
    valid,
    submit,
  };
}

/** Email step content, laid out for the inside of a GrownUpCard. */
export function EmailBody({ form, title }) {
  return (
    <View>
      <Text style={display(30)}>{title}</Text>
      <Text className="mt-1 font-body text-[15px] leading-[22px] text-ink-soft">
        <Ionicons name="people" size={15} color="#3D3D3D" /> For a grown-up: we&apos;ll email a{" "}
        {CODE_LENGTH}-digit code. No password needed, and stars, levels and outfits stay safe.
      </Text>
      <View style={{ marginTop: 18 }}>
        <Field icon="mail-outline" error={form.error} inset>
          <TextInput
            value={form.email}
            onChangeText={form.setEmail}
            placeholder="you@gmail.com"
            placeholderTextColor="#6B6878"
            keyboardType="email-address"
            inputMode="email"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            returnKeyType="send"
            onSubmitEditing={form.submit}
            editable={!form.sending}
            accessibilityLabel="Email address"
            className="ml-3 flex-1 py-4 font-body-bold text-base text-ink"
            style={{ outlineStyle: "none" }}
          />
        </Field>
      </View>
    </View>
  );
}

/** State for the "type the code" step. Submits on its own once every digit is in. */
export function useCodeStep({ email, demoCode: firstDemo = null, onVerified }) {
  const [code, setCodeState] = useState("");
  const [error, setError] = useState(null);
  const [verifying, setVerifying] = useState(false);
  const [demoCode, setDemoCode] = useState(firstDemo);
  const [sentAt, setSentAt] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());
  const [focusSignal, setFocusSignal] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, []);
  const resendIn = Math.max(0, RESEND_SECONDS - Math.floor((now - sentAt) / 1000));

  const check = async (value) => {
    setVerifying(true);
    setError(null);
    const res = await verifyCode(email, value);
    setVerifying(false);
    if (!res.ok) {
      setError(res.error);
      setCodeState("");
      haptic.error();
      setFocusSignal((n) => n + 1);
      return;
    }
    Keyboard.dismiss();
    haptic.success();
    sfx("match");
    onVerified(res.account);
  };

  const setCode = (value) => {
    setCodeState(value);
    if (error) setError(null);
    if (value.length === CODE_LENGTH && !verifying) check(value);
  };

  const resend = async () => {
    if (resendIn > 0) return;
    setCodeState("");
    setError(null);
    const res = await requestCode(email);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setDemoCode(res.demoCode ?? null);
    setSentAt(Date.now());
    setNow(Date.now());
    setFocusSignal((n) => n + 1);
  };

  return { code, setCode, error, verifying, resendIn, resend, demoCode, focusSignal };
}
/** Code step content, laid out for the inside of a GrownUpCard. */
export function CodeBody({ email, form, onChangeEmail }) {
  const waiting = form.resendIn > 0;
  return (
    <View>
      <Text style={display(30)}>Check the inbox</Text>
      <Text className="mt-1 font-body text-[15px] leading-[22px] text-ink-soft">
        Type the {CODE_LENGTH} digits we sent to{" "}
        <Text className="font-body-bold text-ink">{email}</Text>
      </Text>

      <View style={{ marginTop: 18 }}>
        <CodeInput
          focusSignal={form.focusSignal}
          length={CODE_LENGTH}
          value={form.code}
          onChange={form.setCode}
          error={!!form.error}
          disabled={form.verifying}
        />
      </View>

      <View className="mt-2 min-h-[22px] items-center justify-center">
        {form.error ? (
          <Text
            className="text-center font-body-semi text-sm text-[#B42328]"
            accessibilityLiveRegion="polite"
          >
            {form.error}
          </Text>
        ) : form.verifying ? (
          <Text className="font-body-semi text-sm text-ink-mute">Checking…</Text>
        ) : null}
      </View>

      {DEMO_MODE && form.demoCode ? (
        <Animated.View entering={FadeIn.duration(300)} style={{ marginTop: 6 }}>
          <PressableScale
            onPress={() => form.setCode(form.demoCode)}
            scaleTo={0.98}
            accessibilityRole="button"
            accessibilityLabel={`Test code ${form.demoCode}. Tap to fill it in.`}
          >
            <View className="flex-row items-center rounded-2xl bg-[#FFF7D6] px-4 py-3">
              <Ionicons name="flask-outline" size={18} color="#7A5A00" />
              <Text className="ml-3 flex-1 font-body text-sm text-[#5C4500]">
                Test mode, no email is sent. Code:{" "}
                <Text className="font-body-black tracking-[2px] text-ink">{form.demoCode}</Text>
              </Text>
              <Text className="ml-3 font-body-bold text-sm text-ink">Fill in</Text>
            </View>
          </PressableScale>
        </Animated.View>
      ) : null}

      <View className="mt-3 flex-row items-center justify-between">
        <TextButton title="Change email" onPress={onChangeEmail} />
        <TextButton
          title={waiting ? `Resend in ${form.resendIn}s` : "Resend code"}
          onPress={form.resend}
          disabled={waiting || form.verifying}
        />
      </View>
    </View>
  );
}
