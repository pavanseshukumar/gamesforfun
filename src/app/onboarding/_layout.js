import { Stack } from "expo-router";
import { Keyboard } from "react-native";

import { NIGHT } from "../../theme";

// Each sign-up step is its own screen. Whenever one starts leaving (button,
// swipe-back or Android back), the keyboard goes away with it, so it can
// never linger over a screen that has no text field.
const dismiss = () => Keyboard.dismiss();

export default function OnboardingLayout() {
  // Behind a sliding step: the night shell colour, so steps never flash another colour.
  const backdrop = NIGHT.base;
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: "slide_from_right",
        contentStyle: { backgroundColor: backdrop },
      }}
      screenListeners={{ blur: dismiss, beforeRemove: dismiss, transitionStart: dismiss }}
    >
      <Stack.Screen name="index" options={{ animation: "fade" }} />
    </Stack>
  );
}
