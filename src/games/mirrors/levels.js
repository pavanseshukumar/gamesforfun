import { makeLevel } from "./logic";

// [name, cols, rows, turns, sleeping buddies, decoy mirrors, walls]
const SPEC = [
  ["First Light", 4, 4, 1, 1, 0, 0],
  ["Corner Shine", 4, 4, 2, 2, 0, 0],
  ["Zig Zag", 5, 5, 2, 2, 1, 0],
  ["Night Light", 5, 5, 3, 2, 1, 1],
  ["Two Sleepers", 5, 5, 3, 3, 2, 1],
  ["Bounce House", 5, 6, 4, 3, 2, 1],
  ["Lantern Path", 6, 6, 4, 3, 3, 2],
  ["Moonbeam", 6, 6, 5, 3, 3, 2],
  ["Starlight", 6, 7, 5, 4, 4, 2],
  ["Wake Up!", 6, 7, 6, 4, 4, 3],
  ["Disco Room", 7, 7, 6, 4, 5, 3],
  ["Long Beam", 7, 7, 7, 5, 5, 3],
  ["Laser Maze", 7, 8, 7, 5, 6, 4],
  ["Sunrise", 7, 8, 8, 5, 6, 4],
  ["Grand Mirror", 8, 8, 8, 6, 7, 4],
];

const cache = new Map();
export function getLevel(i) {
  if (!cache.has(i)) {
    const [name, cols, rows, turns, lamps, decoys, walls] = SPEC[i];
    cache.set(i, { name, ...makeLevel(cols, rows, { turns, lamps, decoys, walls }, i + 1) });
  }
  return cache.get(i);
}

export const LEVEL_NAMES = SPEC.map(([name]) => ({ name }));
export const LEVEL_COUNT = SPEC.length;
