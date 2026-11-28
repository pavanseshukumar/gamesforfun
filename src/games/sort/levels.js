import { makePuzzle } from "./logic";

// [name, colours, empty jars] — more colours, and fewer spare jars later on.
const SPEC = [
  ["First Sort", 2, 1],
  ["Sweet Pair", 3, 2],
  ["Candy Shop", 3, 2],
  ["Jelly Jars", 4, 2],
  ["Gum Drops", 4, 2],
  ["Lolly Mix", 4, 1],
  ["Sugar Rush", 5, 2],
  ["Fizz Pop", 5, 2],
  ["Taffy Twist", 5, 1],
  ["Rainbow Drops", 6, 2],
  ["Choc Shop", 6, 2],
  ["Marshmallow", 6, 2],
  ["Sherbet", 7, 2],
  ["Candy Castle", 7, 2],
  ["Sweet Storm", 7, 2],
  ["Bonbon Bonanza", 8, 2],
  ["Gobstopper", 8, 2],
  ["Sugar Summit", 8, 2],
];

const cache = new Map();
/** Level i (0-based), built on first use: generating and solving takes a moment. */
export function getLevel(i) {
  if (!cache.has(i)) {
    const [name, colours, empties] = SPEC[i];
    cache.set(i, { name, colours, ...makePuzzle(colours, empties, i + 1) });
  }
  return cache.get(i);
}

export const LEVEL_NAMES = SPEC.map(([name]) => ({ name }));
export const LEVEL_COUNT = SPEC.length;
