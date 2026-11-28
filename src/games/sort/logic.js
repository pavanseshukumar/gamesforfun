/**
 * Sort the Snacks: jars of mixed candies. Tap a jar, then another, to pour
 * its top candies (all the same colour) onto a jar that's empty or has that
 * colour on top. Sorted when every jar is empty or full of one colour.
 * Pure and seeded; a solver proves every level can be sorted and sets par.
 */
import { createRng, hashString } from "../../lib/random";

export const CAPACITY = 4;

const top = (jar) => jar[jar.length - 1];

/** Can the top of jar `from` pour onto jar `to`? */
export function canPour(jars, from, to, cap = CAPACITY) {
  if (from === to) return false;
  const a = jars[from];
  const b = jars[to];
  if (!a.length || b.length >= cap) return false;
  return !b.length || top(b) === top(a);
}

/** Pours the run of same-coloured candies on top of `from` (as many as fit). */
export function pour(jars, from, to, cap = CAPACITY) {
  if (!canPour(jars, from, to, cap)) return null;
  const a = [...jars[from]];
  const b = [...jars[to]];
  const colour = top(a);
  while (a.length && top(a) === colour && b.length < cap) b.push(a.pop());
  const next = [...jars];
  next[from] = a;
  next[to] = b;
  return next;
}

const uniform = (jar) => jar.every((c) => c === jar[0]);

export const isSorted = (jars, cap = CAPACITY) =>
  jars.every((j) => j.length === 0 || (j.length === cap && uniform(j)));

const keyOf = (jars) =>
  jars
    .map((j) => j.join(","))
    .sort()
    .join("|");

/**
 * Finds a sequence of pours that sorts the jars (not always the shortest).
 * @returns {[number, number][] | null}
 */
export function solve(start, cap = CAPACITY, limit = 200000) {
  const seen = new Set();
  const path = [];
  let budget = limit;
  const dfs = (jars) => {
    if (isSorted(jars, cap)) return true;
    if (--budget <= 0) return false;
    const k = keyOf(jars);
    if (seen.has(k)) return false;
    seen.add(k);
    const moves = [];
    for (let f = 0; f < jars.length; f++) {
      const a = jars[f];
      if (!a.length || (a.length === cap && uniform(a))) continue;
      for (let t = 0; t < jars.length; t++) {
        if (!canPour(jars, f, t, cap)) continue;
        const b = jars[t];
        // Moving a whole single-colour jar into an empty one changes nothing.
        if (!b.length && uniform(a)) continue;
        // Prefer pours that build on a matching colour.
        moves.push([f, t, b.length ? 0 : 1]);
      }
    }
    moves.sort((x, y) => x[2] - y[2]);
    for (const [f, t] of moves) {
      path.push([f, t]);
      if (dfs(pour(jars, f, t, cap))) return true;
      path.pop();
    }
    return false;
  };
  return dfs(start) ? [...path] : null;
}

/** A seeded, solvable mix: `colours` full jars of candy plus `empties` empty jars. */
export function makePuzzle(colours, empties, seed) {
  for (let attempt = 0; attempt < 60; attempt++) {
    const rand = createRng(hashString(`sort:${seed}:${attempt}`));
    const candies = [];
    for (let c = 0; c < colours; c++) for (let k = 0; k < CAPACITY; k++) candies.push(c);
    for (let i = candies.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [candies[i], candies[j]] = [candies[j], candies[i]];
    }
    const jars = [];
    for (let c = 0; c < colours; c++) jars.push(candies.slice(c * CAPACITY, (c + 1) * CAPACITY));
    for (let e = 0; e < empties; e++) jars.push([]);
    // Not already (nearly) sorted: no jar may start full of one colour.
    if (jars.some((j) => j.length === CAPACITY && uniform(j))) continue;
    const solution = solve(jars);
    if (solution) return { jars, par: solution.length };
  }
  throw new Error("could not build a sortable puzzle");
}

/** 3 stars at or under par, 2 within half again, otherwise 1. */
export function starsFor(moves, par) {
  if (moves <= par) return 3;
  if (moves <= Math.ceil(par * 1.5)) return 2;
  return 1;
}
