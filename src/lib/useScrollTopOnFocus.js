import { useFocusEffect } from "expo-router";
import { useCallback, useRef } from "react";

/**
 * A ref for a screen's main ScrollView that puts it back at the top whenever
 * the screen comes into focus (switching tabs, or coming back from a game or a
 * page opened on top). Tab screens stay mounted, so without this they reopen
 * wherever they were last scrolled to.
 */
export default function useScrollTopOnFocus() {
  const ref = useRef(null);
  useFocusEffect(
    useCallback(() => {
      ref.current?.scrollTo({ x: 0, y: 0, animated: false });
    }, []),
  );
  return ref;
}
