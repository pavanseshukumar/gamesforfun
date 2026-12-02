import { Easing, ReduceMotion, withTiming } from "react-native-reanimated";

// Shared motion tokens so the whole app moves with one personality: things glide
// and ease into place. No springs, overshoot or wobble anywhere.
export const DURATION = { fast: 120, base: 220, slow: 500 };

/**
 * Animate to `to` with a smooth ease-out. Works on the JS and UI threads, and
 * jumps straight to the end when the OS asks for reduced motion.
 */
export function settle(to, duration, callback) {
  "worklet";
  // The default is a literal (DURATION.base), not a reference: called from a
  // gesture on the UI thread, a worklet can't see module constants used in a
  // default parameter, and that crashed Picture Slider.
  return withTiming(
    to,
    {
      duration: duration ?? 220,
      easing: Easing.out(Easing.cubic),
      reduceMotion: ReduceMotion.System,
    },
    callback,
  );
}
