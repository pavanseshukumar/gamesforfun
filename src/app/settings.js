import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Alert, Platform, ScrollView, Switch, Text, TextInput, View } from "react-native";

import BuddyPage, {
  GLASS,
  GOLD,
  MUTED,
  Row,
  Section,
  Segmented,
  useBuddyTone,
} from "../components/BuddyPage";
import Mascot, { MASCOTS } from "../components/Mascot";
import { auraColour } from "../components/onboarding/BuddyField";
import PressableScale from "../components/PressableScale";
import useOutfit from "../games/useOutfit";
import { haptic } from "../lib/haptics";
import { sfx } from "../lib/sound";
import { useGameStore } from "../store/useGameStore";
import { FONTS } from "../theme";

function confirm(title, message, onYes, yesLabel = "Reset") {
  if (Platform.OS === "web") {
    if (window.confirm(`${title}\n\n${message}`)) onYes();
    return;
  }
  Alert.alert(title, message, [
    { text: "Cancel", style: "cancel" },
    { text: yesLabel, style: "destructive", onPress: onYes },
  ]);
}

/** Switch colours on glass: the buddy's glow when on. */
const toggleFor = (aura) => ({
  trackColor: { true: aura, false: "rgba(255,255,255,0.18)" },
  thumbColor: "#fff",
  activeThumbColor: "#fff",
});

/** Settings: the player's own things first, grown-up things last. */
export default function Settings() {
  const { buddy, aura } = useBuddyTone();
  const toggle = toggleFor(aura);
  const { outfit } = useOutfit();
  const name = useGameStore((s) => s.name);
  const account = useGameStore((s) => s.account);
  const signOut = useGameStore((s) => s.signOut);
  const haptics = useGameStore((s) => s.haptics);
  const setName = useGameStore((s) => s.setName);
  const setAvatar = useGameStore((s) => s.setAvatar);
  const setHaptics = useGameStore((s) => s.setHaptics);
  const sound = useGameStore((s) => s.sound ?? true);
  const setSound = useGameStore((s) => s.setSound);
  const resetStats = useGameStore((s) => s.resetStats);
  const setOnboarded = useGameStore((s) => s.setOnboarded);
  const catchMode = useGameStore((s) => s.controls?.colorCatch ?? "tilt");
  const setControl = useGameStore((s) => s.setControl);

  return (
    <BuddyPage
      title="Settings"
      hero={
        <Text
          style={{
            marginTop: 14,
            marginBottom: -6,
            fontFamily: FONTS.black,
            fontSize: 12,
            letterSpacing: 1.4,
            textTransform: "uppercase",
            color: GOLD,
          }}
        >
          Make it yours
        </Text>
      }
    >
      <Section title="Me" delay={40} padded={false}>
        <View className="flex-row items-center px-4 pb-3 pt-4">
          <View
            style={{
              width: 66,
              height: 66,
              borderRadius: 33,
              borderWidth: 2,
              borderColor: aura,
              backgroundColor: `${aura}2E`,
              alignItems: "center",
              justifyContent: "center",
              overflow: "hidden",
              shadowColor: aura,
              shadowOpacity: 0.5,
              shadowRadius: 10,
              shadowOffset: { width: 0, height: 0 },
            }}
          >
            <View style={{ marginTop: 12 }}>
              <Mascot variant={buddy} size={56} animated={false} outfit={outfit} />
            </View>
          </View>
          <View className="ml-3 flex-1">
            <Text className="font-body-semi text-xs" style={{ color: MUTED }}>
              My name
            </Text>
            <View
              className="mt-1 flex-row items-center rounded-full px-4"
              style={{ ...GLASS, minHeight: 48 }}
            >
              <TextInput
                value={name}
                onChangeText={(t) => setName(t.slice(0, 14))}
                placeholder="Player"
                placeholderTextColor="rgba(255,255,255,0.4)"
                maxLength={14}
                autoCorrect={false}
                accessibilityLabel="Your name"
                className="flex-1 py-2.5 font-body-bold text-base text-white"
                style={{ outlineStyle: "none" }}
              />
              <Ionicons name="pencil" size={15} color="rgba(255,255,255,0.5)" />
            </View>
          </View>
        </View>
        <Text className="ml-4 mt-1 font-body-semi text-xs" style={{ color: MUTED }}>
          My buddy
        </Text>
        {/* One row of every buddy; the screen's colour follows the one picked. */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: 12,
            paddingTop: 8,
            paddingBottom: 16,
            gap: 8,
          }}
        >
          {Object.entries(MASCOTS).map(([key, m]) => {
            const selected = key === buddy;
            return (
              <PressableScale
                key={key}
                onPress={() => {
                  haptic.select();
                  setAvatar(key);
                }}
                hapticFeedback={false}
                accessibilityRole="radio"
                accessibilityLabel={m.name}
                accessibilityState={{ selected }}
              >
                <View className="items-center" style={{ width: 64 }}>
                  <View
                    style={{
                      width: 58,
                      height: 58,
                      borderRadius: 29,
                      borderWidth: selected ? 2 : 1,
                      borderColor: selected ? auraColour(key) : "rgba(255,255,255,0.1)",
                      backgroundColor: selected ? `${auraColour(key)}33` : "rgba(255,255,255,0.06)",
                      shadowColor: auraColour(key),
                      shadowOpacity: selected ? 0.55 : 0,
                      shadowRadius: 10,
                      shadowOffset: { width: 0, height: 0 },
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Mascot variant={key} size={42} animated={false} />
                  </View>
                  <Text
                    className={`mt-1 text-xs ${selected ? "font-body-black" : "font-body"}`}
                    style={{ color: selected ? "#FFFFFF" : MUTED }}
                  >
                    {m.name}
                  </Text>
                </View>
              </PressableScale>
            );
          })}
        </ScrollView>
      </Section>

      <Section title="Sound and feel" delay={100} padded={false}>
        <Row
          icon={sound ? "volume-high" : "volume-mute"}
          color="#FF9A4D"
          title="Sound effects"
          detail="Pops, chimes and fanfares"
          right={
            <Switch
              value={sound}
              onValueChange={(v) => {
                setSound(v);
                if (v) setTimeout(() => sfx("match"), 50);
              }}
              accessibilityLabel="Sound effects"
              {...toggle}
            />
          }
        />
        <Row
          icon="phone-portrait"
          color="#7AA6FF"
          title="Haptics"
          detail={Platform.OS === "web" ? "Works on phones" : "Feel taps, hits and wins"}
          last
          right={
            <Switch
              value={haptics}
              onValueChange={(v) => {
                setHaptics(v);
                if (v) haptic.medium();
              }}
              accessibilityLabel="Haptics"
              {...toggle}
            />
          }
        />
      </Section>

      <Section title="Color Catch controls" delay={160}>
        <Segmented
          role="radio"
          value={catchMode}
          onChange={(key) => setControl("colorCatch", key)}
          options={[
            { id: "tilt", label: "Tilt phone", icon: "phone-landscape-outline" },
            { id: "drag", label: "Drag finger", icon: "hand-left-outline" },
          ]}
        />
        <Text className="ml-2 mt-2 font-body text-xs" style={{ color: MUTED }}>
          Tilt falls back to drag on devices without a motion sensor.
        </Text>
      </Section>

      <Section title="For grown-ups" delay={220} padded={false} gold>
        {account ? (
          <Row
            icon="mail"
            color="#7AA6FF"
            title={account.email}
            detail="Signed in · tap to sign out"
            onPress={() =>
              confirm(
                "Sign out?",
                "Your progress stays on this device.",
                () => signOut(),
                "Sign out",
              )
            }
          />
        ) : (
          <Row
            icon="mail"
            color="#7AA6FF"
            title="Sign in with email"
            detail="Playing as a guest · progress lives on this device"
            onPress={() => router.push("/account")}
          />
        )}
        <Row
          icon="play-circle"
          color="#6FE0A8"
          title="Replay intro"
          detail="See the welcome screens again"
          onPress={() => setOnboarded(false)}
        />
        <Row
          icon="refresh"
          danger
          last
          title="Reset progress"
          detail="Erase scores, XP, streaks and trophies"
          onPress={() =>
            confirm(
              "Reset all progress?",
              "Best scores, XP, streaks and trophies will be erased.",
              () => {
                resetStats();
                haptic.success();
              },
            )
          }
        />
      </Section>

      <Text
        className="mt-8 text-center font-body text-xs"
        style={{ color: "rgba(255,255,255,0.4)" }}
      >
        Playzo · v2.1
      </Text>
    </BuddyPage>
  );
}
