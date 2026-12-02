import { usePreventRemove, useNavigation } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Modal, Text, View } from "react-native";

import { getGame } from "../games/registry";
import useOutfit from "../games/useOutfit";
import { haptic } from "../lib/haptics";
import { useGameStore } from "../store/useGameStore";
import { display } from "../theme";
import { GhostButton, PrimaryButton } from "./Buttons";
import Mascot from "./Mascot";
import { AccentButton, GlassButton, ThemedCard } from "./stage/StageCard";

// Result sheets currently on screen. Once a round has ended there is nothing
// to lose, so going back leaves straight away.
let openResults = 0;

/** Marks a round's result sheet as showing while the calling component is mounted. */
export function useRoundOver() {
  useEffect(() => {
    openResults++;
    return () => {
      openResults--;
    };
  }, []);
}

// Only "go back" leaves a game by accident: the header button, Android's back
// button and the iOS swipe. Replaces ("Next level", "All levels") pass through.
const BACK_ACTIONS = new Set(["GO_BACK", "POP"]);

/**
 * Asks before a game screen is left with back. Returns the prompt to render.
 * Used by GameHeader, so every game screen gets it. `onAsk(true|false)` fires
 * when the prompt opens and when the player chooses to stay, so a real-time
 * game can pause behind it.
 */
export function useExitConfirm({ onAsk, theme, active = true } = {}) {
  const navigation = useNavigation();
  const pending = useRef(null);
  const [asking, setAsking] = useState(false);
  const onAskRef = useRef(onAsk);
  useEffect(() => {
    onAskRef.current = onAsk;
  }, [onAsk]);
  // Set once leaving is allowed: the guard switches off, then the held action runs.
  const [leaving, setLeaving] = useState(null);

  // `active: false` (e.g. before a round has started) lets back leave without asking.
  usePreventRemove(leaving == null && active, ({ data }) => {
    if (openResults > 0 || !BACK_ACTIONS.has(data.action.type)) {
      setLeaving(data.action);
      return;
    }
    pending.current = data.action;
    haptic.select();
    setAsking(true);
    onAskRef.current?.(true);
  });

  useEffect(() => {
    if (leaving) navigation.dispatch(leaving);
  }, [leaving, navigation]);

  const stay = useCallback(() => {
    pending.current = null;
    setAsking(false);
    onAskRef.current?.(false);
  }, []);

  const leave = useCallback(() => {
    const action = pending.current;
    pending.current = null;
    setAsking(false);
    if (action) setLeaving(action);
  }, []);

  return <ExitPrompt visible={asking} onStay={stay} onLeave={leave} theme={theme} />;
}

/** The "Leave the game?" card on its own, for screens with their own back handling. */
export function ExitPrompt({ visible, onStay, onLeave, theme }) {
  const avatar = useGameStore((s) => s.avatar);
  const { outfit } = useOutfit();
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onStay}
    >
      <View
        style={{
          flex: 1,
          backgroundColor: "rgba(20,20,30,0.45)",
          alignItems: "center",
          justifyContent: "center",
          padding: 24,
        }}
      >
        {theme ? (
          // Redesigned games: the game's colours and its own buddy (as on its other cards).
          <ThemedCard theme={theme} mascot={getGame(theme)?.mascot ?? avatar} mood="wow">
            <Text style={[display(30), { color: "#FFFFFF", textAlign: "center" }]}>
              Leave the game?
            </Text>
            <Text className="mt-1 text-center font-body-semi text-base text-white/75">
              This round won’t be saved.
            </Text>
            <AccentButton
              theme={theme}
              title="Keep playing"
              icon="play"
              onPress={onStay}
              style={{ alignSelf: "stretch", marginTop: 22 }}
            />
            <GlassButton
              title="Leave game"
              onPress={onLeave}
              style={{ alignSelf: "stretch", marginTop: 10 }}
            />
          </ThemedCard>
        ) : (
          <View style={{ width: "100%", maxWidth: 360 }}>
            <View style={{ alignItems: "center", marginBottom: -44, zIndex: 2 }}>
              <Mascot variant={avatar} size={110} mood="wow" outfit={outfit} />
            </View>
            <View className="items-center rounded-[32px] bg-white px-6 pb-6 pt-14">
              <Text style={[display(30), { textAlign: "center" }]}>Leave the game?</Text>
              <Text className="mt-1 text-center font-body-semi text-base text-ink-soft">
                This round won’t be saved.
              </Text>
              <PrimaryButton
                title="Keep playing"
                icon="play"
                onPress={onStay}
                style={{ alignSelf: "stretch", marginTop: 22 }}
              />
              <GhostButton
                title="Leave game"
                onPress={onLeave}
                style={{ alignSelf: "stretch", marginTop: 10 }}
              />
            </View>
          </View>
        )}
      </View>
    </Modal>
  );
}
