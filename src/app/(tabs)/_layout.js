import SwipeTabs from "../../components/SwipeTabs";

// The bottom bar holds what children do most: today's path, every game, and
// dressing up their buddy. Swipe sideways between them (WhatsApp style) or tap
// the bar. Profile (with Trophies and Settings) opens from the buddy at the top
// of Home; the round Surprise button jumps into a random game.
export default function TabsLayout() {
  return (
    <SwipeTabs>
      <SwipeTabs.Screen name="index" />
      <SwipeTabs.Screen name="games" />
      <SwipeTabs.Screen name="dress-up" />
    </SwipeTabs>
  );
}
