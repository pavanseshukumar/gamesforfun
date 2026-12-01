import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Alert, Platform, ScrollView, Switch, Text, TextInput, View } from "react-native";

import BuddyPage, { Row, Section, useBuddyTone } from "../components/BuddyPage";
import Mascot, { MASCOTS } from "../components/Mascot";
import PressableScale from "../components/PressableScale";
import useOutfit from "../games/useOutfit";
import { haptic } from "../lib/haptics";
import { sfx } from "../lib/sound";
import { useGameStore } from "../store/useGameStore";
import { INK } from "../theme";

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

const toggle = {
  trackColor: { true: INK, false: "#D9D6E5" },
  thumbColor: "#fff",
  activeThumbColor: "#fff",
};

/** Settings: the player's own things first, grown-up things last. */
export default function Settings() {
  const { buddy, tone } = useBuddyTone();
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
    <BuddyPage title="Settings">
      <Section title="Me" delay={40} padded={false}>
        <View className="flex-row items-center px-4 pb-3 pt-4">
          <View className="h-16 w-16 items-center justify-center overflow-hidden rounded-[22px] bg-[#F4F2FA]">
            <View style={{ marginTop: 10 }}>
              <Mascot variant={buddy} size={56} animated={false} outfit={outfit} />
            </View>
          </View>
          <View className="ml-3 flex-1">
            <Text className="font-body-semi text-xs text-ink-mute">My name</Text>
            <View
              className="mt-1 flex-row items-center rounded-full bg-[#F4F2FA] px-4"
              style={{ minHeight: 48 }}
            >
              <TextInput
                value={name}
                onChangeText={(t) => setName(t.slice(0, 14))}
                placeholder="Player"
                placeholderTextColor="#6B6878"
                maxLength={14}
                autoCorrect={false}
                accessibilityLabel="Your name"
                className="flex-1 py-2.5 font-body-bold text-base text-ink"
                style={{ outlineStyle: "none" }}
              />
              <Ionicons name="pencil" size={15} color="#6B6878" />
            </View>
          </View>
        </View>
        <Text className="ml-4 mt-1 font-body-semi text-xs text-ink-mute">My buddy</Text>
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
                      borderWidth: 3,
                      borderColor: selected ? INK : "transparent",
                      backgroundColor: selected ? m.light : "#F4F2FA",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Mascot variant={key} size={42} animated={false} />
                  </View>
                  <Text
                    className={`mt-1 text-xs ${selected ? "font-body-black text-ink" : "font-body text-ink-mute"}`}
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
          color="#FF7A1A"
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
          color="#2F6FF0"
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
        <View
          style={{
            flexDirection: "row",
            padding: 5,
            borderRadius: 999,
            backgroundColor: "#F4F2FA",
          }}
        >
          {[
            ["tilt", "Tilt phone", "phone-landscape-outline"],
            ["drag", "Drag finger", "hand-left-outline"],
          ].map(([key, label, icon]) => {
            const on = catchMode === key;
            return (
              <PressableScale
                key={key}
                style={{ flex: 1 }}
                onPress={() => setControl("colorCatch", key)}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
              >
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "center",
                    paddingVertical: 12,
                    borderRadius: 999,
                    backgroundColor: on ? INK : "transparent",
                  }}
                >
                  <Ionicons name={icon} size={16} color={on ? "#fff" : INK} />
                  <Text
                    className="ml-2 font-body-bold text-sm"
                    style={{ color: on ? "#fff" : INK }}
                  >
                    {label}
                  </Text>
                </View>
              </PressableScale>
            );
          })}
        </View>
        <Text className="ml-2 mt-2 font-body text-xs text-ink-mute">
          Tilt falls back to drag on devices without a motion sensor.
        </Text>
      </Section>

      <Section title="For grown-ups" delay={220} padded={false}>
        {account ? (
          <Row
            icon="mail"
            color="#2F6FF0"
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
            color="#2F6FF0"
            title="Sign in with email"
            detail="Playing as a guest · progress lives on this device"
            onPress={() => router.push("/account")}
          />
        )}
        <Row
          icon="play-circle"
          color="#1FB865"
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

      <Text className="mt-8 text-center font-body text-xs" style={{ color: tone, opacity: 0.7 }}>
        Playzo · v2.1
      </Text>
    </BuddyPage>
  );
}
