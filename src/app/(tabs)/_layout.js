import { Tabs } from "expo-router";

import TabBar from "../../components/TabBar";
import { MASCOTS } from "../../games/buddies";
import { useGameStore } from "../../store/useGameStore";

// The bottom bar holds what children do most: today's path, every game, and
// dressing up their buddy. Profile (with Trophies and Settings) opens from the
// buddy at the top of Home; the round Surprise button jumps into a random game.
export default function TabsLayout() {
  // Tabs crossfade over this: the player's buddy colour, never a stray default.
  const avatar = useGameStore((s) => s.avatar);
  const backdrop = MASCOTS[avatar]?.base ?? "#B08CFF";
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{
        headerShown: false,
        animation: "fade",
        sceneStyle: { backgroundColor: backdrop },
      }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="games" />
      <Tabs.Screen name="dress-up" />
    </Tabs>
  );
}
