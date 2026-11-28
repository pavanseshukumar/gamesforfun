/**
 * Spot the Difference: two scenes of buddies, the same except for a few
 * changes. Tap where they differ. Changes:
 *   hat     — a hat added, removed or swapped
 *   swap    — a different buddy in the same spot
 *   missing — a buddy is gone
 *   mood    — a different face (and arms up or down): the subtle one
 * Pure and seeded: the tests check the scenes differ in exactly those spots.
 */
import { MASCOTS } from "../buddies";
import { ITEMS } from "../wardrobe";

export const VARIANTS = Object.keys(MASCOTS);
const HATS = ITEMS.filter((i) => i.slot === "hat").map((i) => i.id);
const MOODS = ["happy", "cheer", "wow", "cool"];
export const KINDS = ["hat", "swap", "missing", "mood"];

export const DIFFER_DEFAULTS = {
  duration: 90, // seconds
  crowd: 7, // buddies in the first scene
  growth: 1, // more buddies each scene
  maxCrowd: 14,
  diffs: 3, // differences per scene
  kinds: ["hat", "swap", "missing"], // which changes appear
  hats: 0.4, // chance a buddy wears a hat to start with
  penalty: 3, // seconds lost per wrong tap
};

/** Seconds a cleared scene adds back to the clock. */
export const CLEAR_SECONDS = 5;

const pick = (rand, list) => list[Math.floor(rand() * list.length)];

/** Applies one change to buddy b. */
function change(kind, b, rand) {
  if (kind === "hat") {
    if (!b.hat) return { ...b, hat: pick(rand, HATS) };
    return rand() < 0.5
      ? { ...b, hat: null }
      : {
          ...b,
          hat: pick(
            rand,
            HATS.filter((h) => h !== b.hat),
          ),
        };
  }
  if (kind === "swap")
    return {
      ...b,
      variant: pick(
        rand,
        VARIANTS.filter((v) => v !== b.variant),
      ),
    };
  if (kind === "missing") return { ...b, gone: true };
  return {
    ...b,
    mood: pick(
      rand,
      MOODS.filter((m) => m !== b.mood),
    ),
  };
}

/**
 * Builds scene pair number `round` (0-based). Positions are fractions of a
 * scene (x, y centres; size a fraction of its width).
 * @returns {{ base: object[], changed: object[], diffs: { i, kind, x, y, r }[] }}
 */
export function makePair(round, rand, cfg = DIFFER_DEFAULTS) {
  const c = { ...DIFFER_DEFAULTS, ...cfg };
  const n = Math.min(c.maxCrowd, c.crowd + round * c.growth);
  const cols = n > 10 ? 5 : 4;
  const rows = Math.ceil((n * 1.1) / cols);
  const cells = [];
  for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) cells.push([q, r]);
  for (let i = cells.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [cells[i], cells[j]] = [cells[j], cells[i]];
  }
  const size = Math.min(0.24, 0.95 / cols);
  const base = cells.slice(0, n).map(([q, r]) => ({
    variant: pick(rand, VARIANTS),
    x: (q + 0.5 + (rand() - 0.5) * 0.3) / cols,
    y: (r + 0.5 + (rand() - 0.5) * 0.25) / rows,
    size: size * (0.85 + rand() * 0.2),
    mood: rand() < 0.6 ? "happy" : pick(rand, MOODS),
    hat: rand() < c.hats ? pick(rand, HATS) : null,
    gone: false,
  }));
  const order = base.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const changed = base.map((b) => ({ ...b }));
  const diffs = order.slice(0, Math.min(c.diffs, n)).map((i) => {
    const kind = pick(rand, c.kinds);
    changed[i] = change(kind, base[i], rand);
    return { i, kind, x: base[i].x, y: base[i].y, r: base[i].size * 0.7 };
  });
  return { base, changed, diffs };
}

/** Which not-yet-found difference a tap at (x, y) hits, or -1. Aspect = scene height / width. */
export function hitDiff(diffs, found, x, y, aspect) {
  let best = -1;
  let bestD = Infinity;
  diffs.forEach((d, k) => {
    if (found.includes(k)) return;
    const dist = Math.hypot(x - d.x, (y - d.y) * aspect);
    if (dist <= d.r && dist < bestD) {
      best = k;
      bestD = dist;
    }
  });
  return best;
}

/** Points for a difference: 10, more if found quickly, more on a streak. */
export function diffPoints(seconds, streak) {
  const quick = Math.max(0, Math.round((8 - seconds) * 1.5));
  return (10 + quick) * Math.min(3, 1 + Math.floor(streak / 4));
}
