import { makeLevel } from "./logic";

// [name, picture, smallest piece, largest piece, turn pieces?]
const SPEC = [
  ["Big Heart", "heart", 4, 6, false],
  ["Little House", "house", 4, 5, false],
  ["Blast Off", "rocket", 3, 5, false],
  ["Pine Tree", "tree", 3, 5, false],
  ["Sail Away", "boat", 3, 5, false],
  ["Swimmy", "fish", 3, 5, false],
  ["Royal Crown", "crown", 3, 4, false],
  ["Toadstool", "mushroom", 3, 5, true],
  ["Kitty", "cat", 3, 5, true],
  ["Zoom Zoom", "car", 3, 5, true],
  ["Ice Cream", "icecream", 3, 4, true],
  ["Rubber Duck", "duck", 3, 4, true],
  ["Shooting Star", "star", 3, 5, true],
  ["Sand Castle", "castle", 3, 5, true],
  ["Heart Puzzle", "heart", 2, 4, true],
];

const cache = new Map();
export function getLevel(i) {
  if (!cache.has(i)) {
    const [name, picture, min, max, turn] = SPEC[i];
    cache.set(i, makeLevel(name, picture, min, max, turn, i + 1));
  }
  return cache.get(i);
}

export const LEVEL_NAMES = SPEC.map(([name]) => ({ name }));
export const LEVEL_COUNT = SPEC.length;
