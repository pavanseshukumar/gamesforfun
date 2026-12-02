import { useCallback, useEffect, useRef, useState } from "react";
import { BackHandler } from "react-native";

import { haptic } from "../../lib/haptics";
import { ExitPrompt } from "../ExitConfirm";

/**
 * Back handling for level-based games whose level picker lives on the same
 * screen. Inside a level, back (header button and Android back) returns to the
 * picker; once the level is under way it asks "Leave the game?" first, calling
 * `onPause(true)` while the question is open and `onPause(false)` if you stay.
 *
 * Returns `onBack` for StageHeader and `prompt` to render.
 *
 * @param {{ theme: string, inLevel: boolean, inProgress: boolean,
 *           onLeave: () => void, onPause?: (asking: boolean) => void }} opts
 */
export default function useLevelBack({ theme, inLevel, inProgress, onLeave, onPause }) {
  const [asking, setAsking] = useState(false);
  const latest = useRef({ inLevel, inProgress, onLeave, onPause, asking });
  useEffect(() => {
    latest.current = { inLevel, inProgress, onLeave, onPause, asking };
  });

  const onBack = useCallback(() => {
    const { inProgress: busy, onLeave: leave, onPause: pause } = latest.current;
    if (!busy) {
      leave();
      return;
    }
    haptic.select();
    pause?.(true);
    setAsking(true);
  }, []);

  const stay = useCallback(() => {
    setAsking(false);
    latest.current.onPause?.(false);
  }, []);

  const leave = useCallback(() => {
    setAsking(false);
    latest.current.onPause?.(false);
    latest.current.onLeave();
  }, []);

  // Android's back button takes the same path while a level is open.
  useEffect(() => {
    if (!inLevel) return undefined;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (latest.current.asking) stay();
      else onBack();
      return true;
    });
    return () => sub.remove();
  }, [inLevel, onBack, stay]);

  const prompt = <ExitPrompt visible={asking} onStay={stay} onLeave={leave} theme={theme} />;
  return { onBack, prompt };
}
