import { Tabs } from "expo-router";

import TabBar from "../../components/TabBar";
import { NIGHT } from "../../theme";

// The bottom bar holds what children do most: today's path, every game, and
// dressing up their buddy. Profile (with Trophies and Settings) opens from the
// buddy at the top of Home; the round Surprise button jumps into a random game.
export default function TabsLayout() {
  // Tabs crossfade over the night every tab screen is drawn on. A fixed colour,
  // so changing buddy doesn't redraw the navigator.
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{
        headerShown: false,
        animation: "fade",
        sceneStyle: { backgroundColor: NIGHT.base },
      }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="games" />
      <Tabs.Screen name="dress-up" />
    </Tabs>
  );
}
