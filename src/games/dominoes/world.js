/**
 * Domino Dash: a chain of dominoes stands on steps; some spots are empty
 * "slots". The player fills slots with the dominoes they're given, then
 * pushes the first one: ring the bell at the end!
 *
 * A small purpose-built model rather than a general physics engine (whose
 * chains jam part-way): each domino pivots on its front bottom corner,
 * speeds up as it falls, and when its top corner reaches the next domino
 * it knocks it over and leans on it. React-free and deterministic, so the
 * tests can check every level exactly. World 400 × 560, y grows downward.
 */
export const WORLD = { w: 400, h: 560, ground: 520 };
export const DOMINO = { w: 10, h: 50 };
export const SPACING = 34;
export const BELL_R = 15;
const START_X = 30;
export const STEP_S = 1 / 60;
const SHELF = { w: 34, h: 8 };
const FLAT = Math.PI / 2;
const GRAVITY = 14; // angular acceleration scale (rad/s²)
const TRANSFER = 0.85; // share of speed passed on to the next domino
const KICK = 1.6; // the push, and the least a knocked domino starts with (rad/s)

/**
 * Expands a level description into positions.
 * level: { segs: [{ y, n }] (runs left to right; y = floor), slots: [chain index],
 * decoys: [{ x, y }] }
 */
export function layout(level) {
  const chain = [];
  const steps = [];
  let x = START_X;
  for (const s of level.segs) {
    const sx = x;
    for (let i = 0; i < s.n; i++) chain.push({ x: sx + i * SPACING, y: s.y });
    x += s.n * SPACING;
    if (s.y < WORLD.ground) {
      const left = sx - DOMINO.w / 2 - 3;
      const right = sx + (s.n - 1) * SPACING + DOMINO.w / 2 + 3;
      steps.push({ x: left, y: s.y, w: right - left, h: WORLD.ground - s.y }); // top-left
    }
  }
  const slotSet = new Set(level.slots);
  chain.forEach((d, i) => (d.slot = slotSet.has(i)));
  const last = chain.at(-1);
  const bell = { x: last.x + 36, y: last.y - DOMINO.h * 0.7 };
  const decoys = (level.decoys ?? []).map((d) => ({ ...d, slot: true, decoy: true }));
  const shelves = decoys.map((d) => ({ x: d.x - SHELF.w / 2, y: d.y, w: SHELF.w, h: SHELF.h }));
  return { chain, decoys, steps, shelves, bell, supply: level.slots.length };
}

/** All slots in tap order: real gaps first (chain order), then decoys. */
export function slotsOf(lay) {
  return [...lay.chain.filter((d) => d.slot), ...lay.decoys];
}

const rot = (dx, dy, a) => [
  dx * Math.cos(a) - dy * Math.sin(a),
  dx * Math.sin(a) + dy * Math.cos(a),
];

/** A domino's corners: pivot is its front bottom corner. */
function corners(d, a = d.angle) {
  return [
    [0, 0],
    [-DOMINO.w, 0],
    [-DOMINO.w, -DOMINO.h],
    [0, -DOMINO.h],
  ].map(([dx, dy]) => {
    const [rx, ry] = rot(dx, dy, a);
    return [d.px + rx, d.py + ry];
  });
}

/** The tip (front top corner) of domino d at angle a. */
const tipOf = (d, a) => {
  const [rx, ry] = rot(0, -DOMINO.h, a);
  return [d.px + rx, d.py + ry];
};

function insidePoly([x, y], poly) {
  let sign = 0;
  for (let i = 0; i < poly.length; i++) {
    const [ax, ay] = poly[i];
    const [bx, by] = poly[(i + 1) % poly.length];
    const c = (bx - ax) * (y - ay) - (by - ay) * (x - ax);
    if (Math.abs(c) < 1e-9) continue;
    const s = Math.sign(c);
    if (sign && s !== sign) return false;
    sign = s;
  }
  return true;
}

const insideRect = ([x, y], r) => x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h;

/**
 * Builds the world with dominoes in the chosen slots.
 * @param filled Set of slot indexes (into slotsOf(layout)) that hold a domino.
 */
export function createDominoWorld(level, filled = new Set()) {
  const lay = layout(level);
  const slots = slotsOf(lay);
  const standing = [
    ...lay.chain.filter((d) => !d.slot),
    ...slots.filter((_, i) => filled.has(i)),
  ].sort((a, b) => a.x - b.x || a.y - b.y);
  const pieces = standing.map((d) => ({
    px: d.x + DOMINO.w / 2,
    py: d.y,
    angle: 0,
    spin: 0,
    state: "stand", // stand | fall | lean | down
    on: -1, // the domino it leans on
    decoy: Boolean(d.decoy),
  }));
  const statics = [...lay.steps, ...lay.shelves];
  let rung = false;
  let time = 0;
  let pending = [];

  /** Is the tip at angle a blocked (by a domino, a step, or the floor)? Returns what. */
  const blocked = (i, a) => {
    const d = pieces[i];
    const tip = tipOf(d, a);
    const body = corners(d, a);
    for (let j = 0; j < pieces.length; j++) {
      if (j === i) continue;
      const o = pieces[j];
      if (o.px <= d.px || o.px - d.px > DOMINO.h * 1.6) continue; // only what lies ahead
      const poly = corners(o);
      // Our tip in them, or (going downhill) their top corner under our body.
      if (insidePoly(tip, poly) || poly.slice(2).some((p) => insidePoly(p, body))) {
        return { domino: j };
      }
    }
    for (const r of statics) {
      if (insideRect(tip, r)) return { wall: true };
      // A step's top corners under our body: we lie over the edge.
      if (r.x > d.px - DOMINO.w - 1 && insidePoly([r.x, r.y], body)) return { wall: true };
    }
    if (tip[1] > WORLD.ground) return { wall: true };
    return null;
  };

  /**
   * Turns domino i from `from` towards `to` in small steps (so nothing thin
   * is skipped). Returns the last free angle and what stopped it, if anything.
   */
  const sweep = (i, from, to) => {
    let angle = from;
    while (angle < to) {
      const next = Math.min(to, angle + 0.02);
      const hit = blocked(i, next);
      if (hit) {
        // Close the last bit of the gap.
        let lo = angle;
        let hi = next;
        for (let k = 0; k < 8; k++) {
          const mid = (lo + hi) / 2;
          if (blocked(i, mid)) hi = mid;
          else lo = mid;
        }
        return { angle: lo, hit };
      }
      angle = next;
    }
    return { angle, hit: null };
  };

  const knock = (j, speed) => {
    const o = pieces[j];
    if (o.state !== "stand") return;
    o.state = "fall";
    o.spin = Math.max(KICK, speed * TRANSFER);
    pending.push({ type: "clack", index: j, x: o.px, y: o.py });
  };

  return {
    layout: lay,
    pieces,
    get rung() {
      return rung;
    },
    get time() {
      return time;
    },
    push() {
      knock(0, KICK / TRANSFER);
    },
    step(dt = STEP_S) {
      time += dt;
      pieces.forEach((d, i) => {
        if (d.state === "fall") {
          d.spin += GRAVITY * (Math.sin(d.angle) + 0.12) * dt;
          const { angle, hit } = sweep(i, d.angle, Math.min(FLAT, d.angle + d.spin * dt));
          d.angle = angle;
          const [tx, ty] = tipOf(d, angle);
          if (!rung && Math.hypot(tx - lay.bell.x, ty - lay.bell.y) < BELL_R + 3) {
            rung = true;
            pending.push({ type: "ring", x: lay.bell.x, y: lay.bell.y });
          }
          if (hit?.domino != null) {
            knock(hit.domino, d.spin);
            d.state = "lean";
            d.on = hit.domino;
            d.spin = 0;
          } else if (hit || angle >= FLAT) {
            d.state = "down";
            d.spin = 0;
            pending.push({ type: "thud", index: i });
          }
        } else if (d.state === "lean") {
          // Follow the domino it leans on as that one goes over.
          d.angle = sweep(i, d.angle, FLAT).angle;
        }
      });
    },
    /** Flat [pivotX, pivotY, angle, …] for the sprites. */
    poses() {
      const out = new Array(pieces.length * 3);
      pieces.forEach((d, i) => {
        out[i * 3] = d.px;
        out[i * 3 + 1] = d.py;
        out[i * 3 + 2] = d.angle;
      });
      return out;
    },
    fallen() {
      return pieces.filter((d) => d.state !== "stand").length;
    },
    settled() {
      return pieces.every((d) => d.state !== "fall");
    },
    drain() {
      const out = pending;
      pending = [];
      return out;
    },
  };
}

/** Runs a try headlessly. Returns { rung, time, fallen }. */
export function simulate(level, filled, { maxSeconds = 20, push = true } = {}) {
  const w = createDominoWorld(level, filled);
  if (push) w.push();
  let still = 0;
  while (w.time < maxSeconds && !w.rung) {
    w.step();
    still = w.settled() ? still + 1 : 0;
    if (still > 20) break;
  }
  return { rung: w.rung, time: w.time, fallen: w.fallen() };
}

/** Stars for clearing on try number `tries`. */
export const starsForTries = (tries) => (tries <= 1 ? 3 : tries === 2 ? 2 : 1);
