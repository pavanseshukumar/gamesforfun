import { goalFor, makePuzzle } from "./logic";

// [name, cols, rows, islands, diagonal bridges?] — diagonals arrive at level 6.
const SPEC = [
  ["First Bridge", 4, 4, 3],
  ["Stepping Stones", 5, 5, 4],
  ["Little Bay", 5, 5, 5],
  ["Lily Lake", 5, 6, 6],
  ["Twin Isles", 6, 6, 7],
  ["Slanty Bridge", 5, 5, 5, true],
  ["River Run", 6, 6, 7, true],
  ["Archipelago", 6, 7, 8, true],
  ["Harbour", 7, 7, 9],
  ["Coral Keys", 7, 7, 10, true],
  ["Lagoon", 7, 8, 11, true],
  ["Island Hop", 8, 8, 12],
  ["Sea of Isles", 8, 8, 13, true],
  ["Long Crossing", 8, 9, 14, true],
  ["Big Blue", 9, 9, 15, true],
  ["Bridge Master", 9, 9, 17, true],
];

const cache = new Map();
export function getLevel(i) {
  if (!cache.has(i)) {
    const [name, cols, rows, count, diagonal = false] = SPEC[i];
    cache.set(i, {
      name,
      ...makePuzzle(cols, rows, count, i + 1, diagonal),
      goal: goalFor(count, diagonal),
    });
  }
  return cache.get(i);
}

export const LEVEL_NAMES = SPEC.map(([name]) => ({ name }));
export const LEVEL_COUNT = SPEC.length;
