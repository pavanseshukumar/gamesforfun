import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { Text, View } from "react-native";

import { display, FONTS } from "../../theme";
import { BuddyButton, GLASS, GOLD, Kicker, MUTED } from "../BuddyPage";
import Mascot from "../Mascot";
import Podium from "../Podium";
import PressableScale from "../PressableScale";

const BUDDY = 104;

/** One segment per quest, gold once it's done. */
function Segments({ done, total }) {
  return (
    <View style={{ flexDirection: "row", gap: 5 }}>
      {Array.from({ length: total }, (_, i) => (
        <View
          key={i}
          style={{
            flex: 1,
            height: 7,
            borderRadius: 4,
            backgroundColor: i < done ? GOLD : "rgba(255,255,255,0.14)",
          }}
        />
      ))}
    </View>
  );
}

/**
 * Today's card: the player's buddy on its podium beside how much of today's
 * adventure is done, and one big button for the next thing to do.
 */
export default function TodayCard({ buddy, outfit, aura, today }) {
  const { done, total, next } = today;
  const allDone = !next;
  return (
    <View style={{ ...GLASS, borderRadius: 32, overflow: "hidden" }}>
      {/* A wash of the buddy's colour from the corner it stands in. */}
      <LinearGradient
        colors={[`${aura}38`, `${aura}00`]}
        start={{ x: 0, y: 0.2 }}
        end={{ x: 0.75, y: 1 }}
        style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
      />
      <View style={{ flexDirection: "row", alignItems: "flex-end", padding: 16, paddingBottom: 8 }}>
        <PressableScale
          onPress={() => router.navigate("/dress-up")}
          accessibilityRole="button"
          accessibilityLabel="Dress up your buddy"
        >
          <View
            style={{
              width: BUDDY * 1.25,
              height: BUDDY * 1.3,
              alignItems: "center",
              justifyContent: "flex-end",
            }}
          >
            <Podium size={BUDDY * 0.84} colour={aura} id="home" />
            <View style={{ marginBottom: BUDDY * 0.1 }}>
              <Mascot
                variant={buddy}
                size={BUDDY}
                mood={allDone ? "cheer" : "happy"}
                outfit={outfit}
              />
            </View>
          </View>
        </PressableScale>
        <View style={{ flex: 1, marginLeft: 8, paddingBottom: 12 }}>
          <Kicker style={{ marginLeft: 0, marginBottom: 2 }}>Today&apos;s adventure</Kicker>
          <Text style={[display(30), { color: "#FFFFFF" }]}>
            {done}
            <Text style={{ color: MUTED }}> of {total} done</Text>
          </Text>
          <View style={{ marginTop: 6 }}>
            <Segments done={done} total={total} />
          </View>
          <Text
            numberOfLines={1}
            style={{ fontFamily: FONTS.semi, fontSize: 13, color: MUTED, marginTop: 8 }}
          >
            {allDone ? "Everything done. Amazing!" : `Next: ${next.detail}`}
          </Text>
        </View>
      </View>
      <View style={{ paddingHorizontal: 16, paddingBottom: 16 }}>
        {allDone ? (
          <BuddyButton
            title="Play anything"
            icon="game-controller"
            onPress={() => router.navigate("/games")}
          />
        ) : (
          <BuddyButton title={next.label} icon={next.icon} onPress={next.run} />
        )}
      </View>
    </View>
  );
}
