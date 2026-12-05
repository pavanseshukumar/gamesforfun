/**
 * Memory Flip rules, kept free of React so tests can drive them.
 * Every deck hides one golden pair, celebrated when you match it.
 */

/** Card symbols: an Ionicons glyph, a name for screen readers, and its tile gradient. */
export const SYMBOLS = [
  { icon: "pizza", name: "Pizza", colors: ["#FFB36B", "#FF7A1A"] },
  { icon: "rocket", name: "Rocket", colors: ["#8FB2FF", "#3F6DFF"] },
  { icon: "musical-notes", name: "Music", colors: ["#FF9BC4", "#F0437F"] },
  { icon: "paw", name: "Paw", colors: ["#E0AE88", "#A3622F"] },
  { icon: "planet", name: "Planet", colors: ["#C9A8FF", "#7E58E0"] },
  { icon: "ice-cream", name: "Ice cream", colors: ["#FFC2E0", "#FF6FAE"] },
  { icon: "football", name: "Ball", colors: ["#8FE3A8", "#1FB865"] },
  { icon: "fish", name: "Fish", colors: ["#7FE0EA", "#1F9FB0"] },
  { icon: "leaf", name: "Leaf", colors: ["#B8EB7A", "#5FB82A"] },
  { icon: "balloon", name: "Balloon", colors: ["#FF9A9A", "#E5484D"] },
  { icon: "heart", name: "Heart", colors: ["#FF8FB0", "#E02D6B"] },
  { icon: "umbrella", name: "Umbrella", colors: ["#B9B4FF", "#5B52E0"] },
  { icon: "airplane", name: "Plane", colors: ["#9FD4FF", "#2F8FE0"] },
  { icon: "diamond", name: "Gem", colors: ["#A8F0E4", "#18B39A"] },
];

function shuffle(arr, rand) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

let deckId = 0;
/**
 * A shuffled deck of `pairs` pairs; one random pair is golden.
 * @returns {{ key: string, symbol: number, icon: string, name: string, colors: string[], golden: boolean,
 *            flipped: boolean, matched: boolean }[]}
 */
export function newDeck(pairs, rand = Math.random) {
  deckId++;
  const picks = shuffle(
    SYMBOLS.map((_, i) => i),
    rand,
  ).slice(0, pairs);
  const golden = picks[Math.floor(rand() * picks.length)];
  return shuffle([...picks, ...picks], rand).map((symbol, i) => ({
    key: `${deckId}-${i}`,
    symbol,
    icon: SYMBOLS[symbol].icon,
    name: SYMBOLS[symbol].name,
    colors: SYMBOLS[symbol].colors,
    golden: symbol === golden,
    flipped: false,
    matched: false,
  }));
}

/**
 * What a match is worth. `streak` is the run of matches including this one.
 * @returns {{ label: string }}
 */
export function matchReward(streak, golden) {
  let label = streak >= 2 ? `Combo ×${streak}` : "Match!";
  if (streak >= 5) label = `Combo ×${streak} 🔥`;
  if (golden) label = "Golden pair! ✨";
  return { label };
}

/** XP for a cleared endless deck: fewer moves and longer combos earn more. */
export function xpFor(moves, pairs, bestStreak) {
  return 10 + Math.max(0, 48 - (moves - pairs) * 3) + bestStreak * 2;
}
