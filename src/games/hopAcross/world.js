/**
 * Hop Across: Hop the frog crosses an endless river one row at a time. A tap
 * hops straight ahead to the next row and lands if something solid is
 * underneath. Every row drifts sideways, so you can't wait forever:
 *
 *   - lily pads slowly sink under you;
 *   - logs are wide and never sink, but race toward the bank and sweep you off;
 *   - turtles dive now and then (bubbles warn first): don't be on one when it does;
 *   - every ISLAND_EVERY rows an island lets you rest: it doesn't drift or sink.
 *
 * The river gets harder the further you go, and each run hands out missions
 * one after another ("Ride 2 logs", "Eat 3 flies"…) for bonus points.
 *
 * React-free so the screen and the tests run the same rules. World units:
 * the river is W wide; rows are ROW_H apart (row 0 is the starting bank).
 */
import { createRng, hashString } from "../../lib/random";

export const W = 400;
export const ROW_H = 100;
export const STEP_S = 1 / 60;
export const HOP_S = 0.3; // airtime of one hop
export const MAX_PADS = 3; // per row
export const VIS_ROWS = 8; // rows the sprites cover: one behind, six ahead
export const ISLAND_EVERY = 12;
export const POSE_HEAD = 6;
export const POSE_SLOT = 6; // x, width, fly, sink, kind, dive
const EDGE = 12; // how far past the bank a pad may carry you
const CATCH = 6; // landing forgiveness past a pad's rim
const QUICK_S = 1; // a hop within this long of landing counts as quick

/** What a row is made of. */
export const KIND = { PAD: 0, LOG: 1, TURTLE: 2, ISLAND: 3 };

// Turtles stay up for most of their cycle, warn with bubbles, then dive.
export const TURTLE_CYCLE = 5;
export const TURTLE_UNDER = 1.3;
export const TURTLE_WARN = 1;

export const HOP_DEFAULTS = {
  duration: 0, // seconds; 0 = until you fall in
  speedScale: 1, // how fast rows drift
  padScale: 1, // pad size
  sinkScale: 1, // how long a pad holds you (<1 sinks sooner)
  flyRate: 1, // how often flies sit on pads
  startRow: 0, // difficulty starts as if this many rows were already crossed
};

/** Points: one per row, five per fly, fifteen per golden fly, plus mission bonuses. */
export const FLY_POINTS = 5;
export const GOLD_POINTS = 15;

/** The deterministic layout of row r (r ≥ 1). */
export function rowSpec(seed, r, cfg) {
  const rand = createRng(hashString(`hop:${seed}:${r}`));
  if (r % ISLAND_EVERY === 0) {
    // A full-width resting island: it sits still, so padX is always W / 2.
    return {
      kind: KIND.ISLAND,
      count: 1,
      w: W,
      v: 0,
      span: 3 * W,
      phase: 1.5 * W,
      fly: -1,
      gold: false,
      sink: Infinity,
      off: 0,
    };
  }
  const d = Math.min(1, (r + cfg.startRow) / 45); // difficulty 0 → 1
  // Neighbouring rows always drift opposite ways, so a landing spot always comes round.
  const dir = r % 2 ? 1 : -1;
  const logChance = r >= 5 ? Math.min(0.32, 0.12 + 0.25 * d) : 0;
  const turtleChance = r >= 14 ? Math.min(0.3, 0.14 + 0.2 * d) : 0;
  const roll = rand();
  const kind =
    roll < logChance ? KIND.LOG : roll < logChance + turtleChance ? KIND.TURTLE : KIND.PAD;

  let count;
  let w;
  let speed;
  let sink = Infinity;
  let flyChance = 0;
  if (kind === KIND.LOG) {
    count = d < 0.5 ? 2 : 1 + (rand() < 0.5 ? 1 : 0);
    w = Math.max(130, 200 - 60 * d) * cfg.padScale;
    speed = (70 + 90 * d) * (0.85 + rand() * 0.3);
    flyChance = 0.15;
  } else if (kind === KIND.TURTLE) {
    count = d < 0.5 ? 3 : 2;
    w = Math.max(66, 92 - 20 * d) * cfg.padScale;
    speed = (32 + 50 * d) * (0.85 + rand() * 0.3);
  } else {
    count = d < 0.3 ? 3 : d < 0.65 ? 2 + (rand() < 0.4 ? 1 : 0) : 1 + (rand() < 0.6 ? 1 : 0);
    w = Math.max(58, (112 - 42 * d) * cfg.padScale);
    speed = (38 + 78 * d) * (0.8 + rand() * 0.4);
    sink = (3.6 - 1.2 * d) * cfg.sinkScale; // seconds a pad holds you
    flyChance = 0.28;
  }
  // Leaving an island, a fly always waits on the first row.
  if (r > ISLAND_EVERY && r % ISLAND_EVERY === 1) flyChance = 1;
  const span = W + 2 * w;
  const phase = rand() * span;
  const fly = rand() < flyChance * cfg.flyRate ? Math.floor(rand() * count) : -1;
  const gold = fly >= 0 && rand() < 0.18;
  const off = rand() * TURTLE_CYCLE;
  return { kind, count, w, v: speed * cfg.speedScale * dir, span, phase, fly, gold, sink, off };
}

/** Centre x of pad j in a row at time t. */
export function padX(spec, j, t) {
  const u =
    (((spec.phase + (j * spec.span) / spec.count + spec.v * t) % spec.span) + spec.span) %
    spec.span;
  return u - spec.w;
}

/**
 * How far turtle j has dived at time t: 0 = up, between 0 and 1 = bubbling
 * (about to dive), 1 = under water. Always 0 for anything that isn't a turtle.
 */
export function diveOf(spec, j, t) {
  if (spec.kind !== KIND.TURTLE) return 0;
  const c = TURTLE_CYCLE;
  const p = (((t + spec.off + (j * c) / spec.count) % c) + c) % c;
  if (p >= c - TURTLE_UNDER) return 1;
  const warnFrom = c - TURTLE_UNDER - TURTLE_WARN;
  return p > warnFrom ? Math.min(0.99, (p - warnFrom) / TURTLE_WARN) : 0;
}

// Missions hand out goals during a run; after the list, it repeats with bigger targets.
const MISSIONS = [
  { stat: "rows", n: 5 },
  { stat: "flies", n: 1 },
  { stat: "logs", n: 2 },
  { stat: "islands", n: 1 },
  { stat: "quick", n: 4 },
  { stat: "turtles", n: 2 },
  { stat: "flies", n: 3 },
  { stat: "rows", n: 15 },
];

function missionText(stat, n) {
  switch (stat) {
    case "rows":
      return `Hop ${n} rows`;
    case "flies":
      return n === 1 ? "Eat a fly" : `Eat ${n} flies`;
    case "logs":
      return `Ride ${n} logs`;
    case "islands":
      return n === 1 ? "Reach the next island" : `Reach ${n} islands`;
    case "quick":
      return `${n} quick hops in a row`;
    default:
      return `Hop on ${n} turtles`;
  }
}

/** The i-th mission of a run: { stat, n, text, bonus }. */
export function missionAt(i) {
  const base = MISSIONS[i % MISSIONS.length];
  const tier = Math.floor(i / MISSIONS.length);
  const n = base.stat === "islands" ? base.n + tier : Math.round(base.n * (1 + tier * 0.6));
  return { stat: base.stat, n, text: missionText(base.stat, n), bonus: 10 * (tier + 1) };
}

export function createHopWorld(cfg = HOP_DEFAULTS, seed = 1) {
  const c = { ...HOP_DEFAULTS, ...cfg };
  const specs = new Map();
  const spec = (r) => {
    if (!specs.has(r)) specs.set(r, rowSpec(seed, r, c));
    return specs.get(r);
  };

  let t = 0;
  let row = 0; // the row Hop is on (or hopping from)
  let pad = -1; // pad index on that row; -1 = the bank
  let dx = 0; // offset from the pad's centre
  let x = W / 2; // on the bank / mid-hop
  let onPad = 0; // seconds on the current pad (or bank)
  let hop = null; // { t } while airborne
  const eaten = new Set(); // "row:pad" flies already eaten
  let cam = 0; // camera y (world), eases after Hop
  let over = false;
  let reason = null; // "splash" | "sank" | "swept" | "dived" | "time"
  let pending = [];
  // Run stats; missions measure progress from where they started.
  const stats = { rows: 0, flies: 0, golds: 0, logs: 0, turtles: 0, islands: 0, quick: 0 };
  let bonus = 0;
  let missionNo = 0;
  let mission = missionAt(0);
  let missionStart = { ...stats };

  const frogX = () => (pad < 0 || hop ? x : padX(spec(row), pad, t) + dx);
  /** Solid thing under x on row r at time tt (a diving turtle isn't), or -1. */
  const padUnder = (r, xx, tt) => {
    const s = spec(r);
    for (let j = 0; j < s.count; j++) {
      if (s.kind === KIND.TURTLE && diveOf(s, j, tt) >= 1) continue;
      if (Math.abs(xx - padX(s, j, tt)) <= s.w / 2 + CATCH) return j;
    }
    return -1;
  };
  const end = (why) => {
    over = true;
    reason = why;
    pending.push({ type: why });
  };
  const progressOf = () =>
    mission.stat === "quick" ? stats.quick : stats[mission.stat] - missionStart[mission.stat];
  const checkMission = () => {
    while (progressOf() >= mission.n) {
      bonus += mission.bonus;
      pending.push({ type: "mission", text: mission.text, bonus: mission.bonus });
      missionNo += 1;
      mission = missionAt(missionNo);
      missionStart = { ...stats };
      if (mission.stat === "quick") stats.quick = 0;
    }
  };

  return {
    config: c,
    spec,
    padUnder,

    /** Starts a hop (ignored mid-air or after the round). */
    hop() {
      if (over || hop) return false;
      x = frogX();
      // Quick hops: leaving within a second of landing keeps the streak going.
      stats.quick = row > 0 && onPad <= QUICK_S ? stats.quick + 1 : 0;
      hop = { t: 0 };
      pending.push({ type: "jump" });
      checkMission();
      return true;
    },

    /** Advances one fixed step; returns events since the last call. */
    step() {
      if (over) return [];
      t += STEP_S;
      if (hop) {
        hop.t += STEP_S;
        if (hop.t >= HOP_S) {
          hop = null;
          row += 1;
          const j = padUnder(row, x, t);
          if (j < 0) {
            pad = -1;
            end("splash");
          } else {
            const s = spec(row);
            pad = j;
            // On the still island Hop stays where he landed (kept clear of the banks).
            if (s.kind === KIND.ISLAND) x = Math.max(24, Math.min(W - 24, x));
            dx = x - padX(s, j, t);
            onPad = 0;
            stats.rows = row;
            if (s.kind === KIND.LOG) stats.logs += 1;
            if (s.kind === KIND.TURTLE) stats.turtles += 1;
            const key = `${row}:${j}`;
            if (s.fly === j && !eaten.has(key)) {
              eaten.add(key);
              if (s.gold) stats.golds += 1;
              else stats.flies += 1;
              pending.push({ type: "fly", gold: s.gold });
            }
            pending.push({ type: "land", row, kind: s.kind });
            if (s.kind === KIND.ISLAND) {
              stats.islands += 1;
              pending.push({ type: "island", n: stats.islands });
            }
            checkMission();
          }
        }
      } else {
        onPad += STEP_S;
        if (pad >= 0) {
          const s = spec(row);
          const fx = frogX();
          if (fx < -EDGE || fx > W + EDGE) end("swept");
          else if (onPad >= s.sink) end("sank");
          else if (s.kind === KIND.TURTLE && diveOf(s, pad, t) >= 1) end("dived");
        }
      }
      if (!over && c.duration && t >= c.duration) end("time");
      // Camera eases toward Hop's row.
      const target = (row + (hop ? hop.t / HOP_S : 0)) * ROW_H;
      cam += (target - cam) * 0.12;
      const out = pending;
      pending = [];
      return out;
    },

    /**
     * Flat poses for the sprites:
     * [cam, frogX, frogY, hopProgress, sinkProgress, baseRow,
     *  then VIS_ROWS × MAX_PADS × (x, width, fly, sink, kind, dive)].
     * A width of 0 means the slot is empty; fly is 0, 1 (fly) or 2 (golden fly).
     * `fromRow` pins the first row shown (the screen passes the rows it has drawn).
     */
    poses(fromRow = Math.max(0, row - 1)) {
      const hp = hop ? hop.t / HOP_S : 0;
      const cur = spec(Math.max(1, row));
      const sinking = pad >= 0 && !hop && Number.isFinite(cur.sink) ? onPad / cur.sink : 0;
      const base = fromRow;
      const out = [cam, frogX(), (row + hp) * ROW_H, hp, sinking, base];
      for (let s = 0; s < VIS_ROWS; s++) {
        const r = base + s;
        for (let j = 0; j < MAX_PADS; j++) {
          const sp = r === 0 ? null : spec(r);
          if (!sp || j >= sp.count) {
            out.push(0, 0, 0, 0, 0, 0);
            continue;
          }
          const mine = r === row && j === pad && !hop;
          const fly = sp.fly === j && !eaten.has(`${r}:${j}`) ? (sp.gold ? 2 : 1) : 0;
          out.push(padX(sp, j, t), sp.w, fly, mine ? sinking : 0, sp.kind, diveOf(sp, j, t));
        }
      }
      return out;
    },

    get time() {
      return t;
    },
    get rows() {
      return stats.rows;
    },
    /** All flies eaten, golden ones included. */
    get flies() {
      return stats.flies + stats.golds;
    },
    get golds() {
      return stats.golds;
    },
    get islands() {
      return stats.islands;
    },
    get bonus() {
      return bonus;
    },
    get missionsDone() {
      return missionNo;
    },
    /** The current mission with its progress: { text, n, done, bonus }. */
    get mission() {
      return { ...mission, done: Math.min(mission.n, progressOf()) };
    },
    get score() {
      return stats.rows + stats.flies * FLY_POINTS + stats.golds * GOLD_POINTS + bonus;
    },
    get over() {
      return over;
    },
    get reason() {
      return reason;
    },
    get airborne() {
      return hop != null;
    },
    get row() {
      return row;
    },
    get frogX() {
      return frogX();
    },
    /** The kind of thing Hop stands on (KIND), or -1 on the bank / mid-air. */
    get standingOn() {
      return pad >= 0 && !hop ? spec(row).kind : -1;
    },
    get padTimeLeft() {
      return pad >= 0 ? spec(row).sink - onPad : Infinity;
    },
  };
}

/**
 * A careful player (used by the tests): hops when the landing is solid, won't
 * carry Hop off the edge straight away, and isn't a turtle about to dive.
 */
export function autoHop(world) {
  if (world.over || world.airborne) return false;
  const x = world.frogX;
  const next = world.row + 1;
  const tLand = world.time + HOP_S + STEP_S;
  const s = world.spec(next);
  if (s.kind === KIND.ISLAND) return true;
  for (let j = 0; j < s.count; j++) {
    const px = padX(s, j, tLand);
    if (Math.abs(x - px) > s.w / 2 - 8) continue;
    // A turtle must be up (not even bubbling) around the landing and stay up a while.
    if (s.kind === KIND.TURTLE) {
      let ok = diveOf(s, j, tLand) === 0;
      for (let k = tLand - 0.1; ok && k <= tLand + 1.2; k += 0.05) ok = diveOf(s, j, k) < 1;
      if (!ok) continue;
    }
    // Where Hop will be 1 s after landing.
    const later = x + s.v * 1;
    if (later > 16 && later < W - 16) return true;
  }
  return false;
}
