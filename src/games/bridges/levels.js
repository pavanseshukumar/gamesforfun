import { goalFor, makePuzzle } from "./logic";

// [name, cols, rows, islands]
const SPEC = [
  ["First Bridge", 4, 4, 3],
  ["Stepping Stones", 5, 5, 4],
  ["Little Bay", 5, 5, 5],
  ["Lily Lake", 5, 6, 6],
  ["Twin Isles", 6, 6, 7],
  ["River Run", 6, 6, 8],
  ["Archipelago", 6, 7, 9],
  ["Harbour", 7, 7, 10],
  ["Coral Keys", 7, 7, 11],
  ["Lagoon", 7, 8, 12],
  ["Island Hop", 8, 8, 13],
  ["Sea of Isles", 8, 8, 14],
  ["Long Crossing", 8, 9, 15],
  ["Big Blue", 9, 9, 16],
  ["Bridge Master", 9, 9, 18],
];

const cache = new Map();
export function getLevel(i) {
  if (!cache.has(i)) {
    const [name, cols, rows, count] = SPEC[i];
    cache.set(i, { name, ...makePuzzle(cols, rows, count, i + 1), goal: goalFor(count) });
  }
  return cache.get(i);
}

export const LEVEL_NAMES = SPEC.map(([name]) => ({ name }));
export const LEVEL_COUNT = SPEC.length;
