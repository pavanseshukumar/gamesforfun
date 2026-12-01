/**
 * Tap Rush rules, React-free so the screen and the tests share them.
 *
 * Orb kinds:
 *   orb     – tap it: 1 point × multiplier
 *   golden  – 5 points × multiplier
 *   grump   – DON'T tap: costs your combo and 2 seconds (ends Sudden Death);
 *             letting it fade is fine
 *   clock   – +3 seconds on the clock
 *   frenzy  – rainbow orb: double points for a few seconds
 * Later in a round some orbs drift, so you have to chase them.
 */

export const KINDS = ["orb", "golden", "grump", "clock", "frenzy"];
export const GRUMP_PENALTY_MS = 2000;
export const CLOCK_BONUS_MS = 3000;
export const FRENZY_MS = 5000;
export const COMBO_STEP = 5; // every 5 hits in a row raises the multiplier

/** Combo multiplier: 1, then +1 every COMBO_STEP hits. */
export const multiplierFor = (combo) => 1 + Math.floor(combo / COMBO_STEP);

/** Points for tapping an orb of `kind` with the combo already counting this hit. */
export function pointsFor(kind, combo, frenzy) {
  if (kind === "grump" || kind === "clock") return 0;
  const base = kind === "golden" ? 5 : kind === "frenzy" ? 3 : 1;
  return base * multiplierFor(combo) * (frenzy ? 2 : 1);
}

/**
 * Picks the kind of the next orb. Grumps join after a few seconds, then the
 * helpers (clocks, frenzy) appear now and then. `extras: false` keeps the
 * classic orbs-and-gold mix (used by some challenge levels).
 */
export function pickKind(elapsed, rand, { goldenRate = 0.08, extras = true } = {}) {
  const r = rand();
  if (extras && elapsed > 6) {
    const grump = Math.min(0.2, 0.08 + (elapsed - 6) * 0.004);
    if (r < grump) return "grump";
    if (r < grump + 0.05) return "clock";
    if (r < grump + 0.09) return "frenzy";
  }
  return rand() < goldenRate ? "golden" : "orb";
}

/**
 * A spot for a new orb of `size` in an area `w`×`h` that doesn't overlap the
 * orbs already there (`taken`: [{ x, y, size }]). Tries a few random spots and
 * returns null if the field is too crowded.
 */
export function placeOrb(taken, size, w, h, rand, tries = 24) {
  const pad = size / 2 + 6;
  if (w < pad * 2 || h < pad * 2) return null;
  for (let i = 0; i < tries; i++) {
    const x = pad + rand() * (w - pad * 2);
    const y = pad + rand() * (h - pad * 2);
    const clear = taken.every((o) => Math.hypot(o.x - x, o.y - y) > (o.size + size) / 2 + 8);
    if (clear) return { x, y };
  }
  return null;
}

/**
 * How far an orb drifts over its life ({ dx, dy } in px), keeping it inside
 * the area. Orbs only start drifting a while into the round.
 */
export function driftFor(elapsed, x, y, size, w, h, rand) {
  if (elapsed < 12 || rand() > Math.min(0.5, (elapsed - 12) * 0.03)) return { dx: 0, dy: 0 };
  const pad = size / 2 + 6;
  const angle = rand() * Math.PI * 2;
  const dist = 40 + rand() * 50;
  const tx = Math.max(pad, Math.min(w - pad, x + Math.cos(angle) * dist));
  const ty = Math.max(pad, Math.min(h - pad, y + Math.sin(angle) * dist));
  return { dx: tx - x, dy: ty - y };
}
