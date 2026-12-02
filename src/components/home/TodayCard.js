import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";

import { display, FONTS } from "../../theme";
import { BuddyButton, GLASS, GOLD, Kicker, MUTED } from "../BuddyPage";

const RING = 104;
const STROKE = 10;

/** A gold ring filling up as today's quests are done, the count in the middle. */
function ProgressRing({ done, total }) {
  const r = (RING - STROKE) / 2;
  const c = 2 * Math.PI * r;
  const ratio = total ? done / total : 0;
  return (
    <View
      style={{ width: RING, height: RING, alignItems: "center", justifyContent: "center" }}
      accessible
      accessibilityLabel={`${done} of ${total} quests done`}
    >
      <Svg width={RING} height={RING} style={{ position: "absolute" }}>
        <Circle
          cx={RING / 2}
          cy={RING / 2}
          r={r}
          stroke="rgba(255,255,255,0.12)"
          strokeWidth={STROKE}
          fill="none"
        />
        {ratio > 0 ? (
          <Circle
            cx={RING / 2}
            cy={RING / 2}
            r={r}
            stroke={GOLD}
            strokeWidth={STROKE}
            strokeLinecap="round"
            strokeDasharray={`${c * ratio} ${c}`}
            fill="none"
            transform={`rotate(-90 ${RING / 2} ${RING / 2})`}
          />
        ) : null}
      </Svg>
      <Text style={[display(30), { color: "#FFFFFF" }]}>
        {done}
        <Text style={{ color: MUTED, fontSize: 20 }}>/{total}</Text>
      </Text>
    </View>
  );
}

/**
 * Today's card: how much of today's adventure is done (a gold ring) and one big
 * button for the next thing to do. The buddy walks the quest trail below it.
 */
export default function TodayCard({ aura, today }) {
  const { done, total, next } = today;
  const allDone = !next;
  return (
    <View style={{ ...GLASS, borderRadius: 32, overflow: "hidden" }}>
      {/* A wash of the buddy's colour from the top corner. */}
      <LinearGradient
        colors={[`${aura}38`, `${aura}00`]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.8, y: 1 }}
        style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
      />
      <View style={{ flexDirection: "row", alignItems: "center", padding: 18, paddingBottom: 14 }}>
        <ProgressRing done={done} total={total} />
        <View style={{ flex: 1, marginLeft: 16 }}>
          <Kicker style={{ marginLeft: 0, marginBottom: 2 }}>Today&apos;s adventure</Kicker>
          <Text style={[display(24), { color: "#FFFFFF" }]} numberOfLines={2}>
            {allDone ? "All done today!" : done ? "Keep going!" : "Let's go!"}
          </Text>
          <Text
            numberOfLines={1}
            style={{ fontFamily: FONTS.semi, fontSize: 13, color: MUTED, marginTop: 2 }}
          >
            {allDone ? "Every quest finished. Amazing!" : `Next: ${next.detail}`}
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
