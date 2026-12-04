import { createContext, useContext } from "react";
import * as focus from "expo-router/build/react-navigation/core/useIsFocused";

// Expo Router's own focus context. `useIsFocused` throws outside a screen (the
// splash draws buddies over the navigator), so this reads the context directly
// and treats "no screen" as active. The fallback keeps working if the internal
// path ever moves: everything then simply counts as active.
const IsFocusedContext = focus?.IsFocusedContext ?? createContext(undefined);

/**
 * Whether the screen this component sits in is the one on show. Tab screens stay
 * mounted, and a game covers the screens below it: looping decoration (idle
 * buddies, drifting bubbles) should pause while this is false, so hidden screens
 * cost nothing per frame.
 */
export default function useScreenActive() {
  return useContext(IsFocusedContext) ?? true;
}
