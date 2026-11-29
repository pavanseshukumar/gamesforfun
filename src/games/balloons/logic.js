/**
 * Balloon Pop Party: balloons float up from the bottom, some carrying a tiny
 * buddy. Tap to pop them: a freed buddy parachutes down, and landing on the
 * bouncy trampoline (which slides along the grass) is a bonus. Pops in quick
 * succession build a combo. Grumpy balloons cost a heart; a gold balloon pops
 * everything around it. React-free: the screen and the tests share it.
 *
 * Units: the play area is 1 wide and `aspect` tall (y = 0 at the top).
 */
import { createRng } from "../../lib/random";
import { MASCOTS } from "../buddies";

export const BALLOON_DEFAULTS = {
  duration: 60, // seconds
  lives: 3,
  spawn: 1, // × how often balloons appear
  speed: 1, // × how fast they rise
  grumps: 0.16, // share of grumpy balloons (rises a little over the round)
  gold: 0.05, // chance of a gold balloon
  buddies: 0.5, // share of balloons carrying a buddy
  tramp: 0.3, // trampoline width (fraction of the area)
  trampSpeed: 1, // × how fast the trampoline slides (0 = still)
  wind: 1, // × how much balloons sway
};

export const MAX_BALLOONS = 14;
export const MAX_CHUTES = 8;
export const RADIUS = 0.075; // balloon body radius (width units)
export const COMBO_WINDOW = 1; // seconds between pops to keep a combo going
export const GOLD_REACH = 0.3;
export const POINTS = { plain: 5, buddy: 10, gold: 20, boing: 15 };
export const BALLOON_COLOURS = ["#FF6B8B", "#4FB7FF", "#FFB43C", "#7BD66B", "#B67CFF", "#FF8A4C"];
const CAST = Object.keys(MASCOTS);
const CHUTE_FALL = 0.26; // width units per second
const GROUND = 0.08; // grass height above the bottom

/** Combo multiplier: ×1, then ×2 from 4 in a row, ×3 from 8, up to ×4. */
export const comboMultiplier = (combo) => Math.min(4, 1 + Math.floor(combo / 4));

export function createBalloonGame(cfg = BALLOON_DEFAULTS, seed = 1, aspect = 1.6) {
  const c = { ...BALLOON_DEFAULTS, ...cfg };
  const rand = createRng(seed);
  const balloons = Array(MAX_BALLOONS).fill(null);
  const chutes = Array(MAX_CHUTES).fill(null);
  const groundY = aspect - GROUND;
  let t = 0;
  let nextSpawn = 0.3;
  let nextId = 1;
  let score = 0;
  let lives = c.lives;
  let combo = 0;
  let bestCombo = 0;
  let lastPop = -99;
  let rescued = 0;
  let boings = 0;
  let popped = 0;
  let over = false;
  let version = 0; // bumps whenever a slot changes kind
  let pending = [];

  const difficulty = () => Math.min(1, t / 70);
  const trampX = () => 0.5 + (0.5 - c.tramp / 2 - 0.04) * Math.sin(t * 0.9 * c.trampSpeed);

  const spawn = () => {
    const slot = balloons.indexOf(null);
    if (slot < 0) return;
    const d = difficulty();
    const roll = rand();
    const grumpShare = c.grumps * (0.7 + 0.6 * d);
    let kind = "plain";
    if (roll < c.gold) kind = "gold";
    else if (roll < c.gold + grumpShare) kind = "grump";
    else if (roll < c.gold + grumpShare + c.buddies) kind = "buddy";
    const r = RADIUS * (kind === "gold" ? 0.9 : 0.9 + rand() * 0.25);
    const bx = r + 0.02 + rand() * (1 - 2 * r - 0.04);
    balloons[slot] = {
      id: nextId++,
      kind,
      bx,
      x: bx,
      y: aspect + r * 3,
      vy: -(0.17 + rand() * 0.1 + 0.1 * d) * c.speed * (kind === "gold" ? 1.3 : 1),
      r,
      phase: rand() * Math.PI * 2,
      sway: (0.015 + rand() * 0.02) * c.wind,
      colour: BALLOON_COLOURS[Math.floor(rand() * BALLOON_COLOURS.length)],
      buddy: CAST[Math.floor(rand() * CAST.length)],
    };
    version++;
  };

  const end = () => {
    if (over) return;
    over = true;
    pending.push({ type: "over" });
  };

  const dropChute = (b) => {
    const slot = chutes.indexOf(null);
    if (slot < 0) return;
    chutes[slot] = {
      id: nextId++,
      buddy: b.buddy,
      x: b.x,
      y: b.y + b.r * 1.9,
      vy: CHUTE_FALL * 0.4,
      state: "fall", // fall | boing | plop
      timer: 0,
      phase: rand() * Math.PI * 2,
    };
    version++;
  };

  /** Pops one balloon (already chosen); returns its event. */
  const burst = (slot, chain = false) => {
    const b = balloons[slot];
    balloons[slot] = null;
    version++;
    if (b.kind === "grump") {
      lives--;
      combo = 0;
      const ev = { type: "grump", x: b.x, y: b.y };
      pending.push(ev);
      if (lives <= 0) end();
      return ev;
    }
    combo = t - lastPop <= COMBO_WINDOW || chain ? combo + 1 : 1;
    lastPop = t;
    bestCombo = Math.max(bestCombo, combo);
    popped++;
    const points = POINTS[b.kind] * comboMultiplier(combo);
    score += points;
    if (b.kind === "buddy") {
      rescued++;
      dropChute(b);
    }
    const ev = { type: "pop", kind: b.kind, x: b.x, y: b.y, colour: b.colour, points, combo };
    pending.push(ev);
    if (b.kind === "gold") {
      // A gold balloon pops every friendly balloon near it.
      balloons.forEach((o, i) => {
        if (o && o.kind !== "grump" && Math.hypot(o.x - b.x, o.y - b.y) < GOLD_REACH)
          burst(i, true);
      });
    }
    return ev;
  };

  return {
    config: c,
    aspect,
    balloons,
    chutes,
    get groundY() {
      return groundY;
    },
    get trampoline() {
      return { x: trampX(), w: c.tramp, y: groundY };
    },
    get time() {
      return t;
    },
    get timeLeft() {
      return Math.max(0, c.duration - t);
    },
    get score() {
      return score;
    },
    get lives() {
      return lives;
    },
    get combo() {
      return t - lastPop <= COMBO_WINDOW ? combo : 0;
    },
    get over() {
      return over;
    },
    get version() {
      return version;
    },
    stats() {
      return { score, rescued, boings, combo: bestCombo, popped };
    },

    step(dt) {
      if (over) return;
      t += dt;
      if (t >= c.duration) {
        end();
        return;
      }
      nextSpawn -= dt;
      if (nextSpawn <= 0) {
        spawn();
        const d = difficulty();
        nextSpawn = ((0.85 - 0.3 * d) / c.spawn) * (0.7 + rand() * 0.6);
      }
      balloons.forEach((b, i) => {
        if (!b) return;
        b.y += b.vy * dt;
        b.x = b.bx + Math.sin(t * 1.6 + b.phase) * b.sway;
        if (b.y < -b.r * 2.6) {
          balloons[i] = null;
          version++;
          if (b.kind === "buddy") {
            combo = 0;
            pending.push({ type: "escape", x: b.x });
          }
        }
      });
      const tr = trampX();
      chutes.forEach((h, i) => {
        if (!h) return;
        h.timer += dt;
        if (h.state === "fall") {
          h.vy = Math.min(CHUTE_FALL, h.vy + dt * 0.5);
          h.y += h.vy * dt;
          h.x += Math.sin(t * 1.3 + h.phase) * 0.03 * dt;
          if (h.y >= groundY - 0.035) {
            h.y = groundY - 0.035;
            h.timer = 0;
            if (Math.abs(h.x - tr) <= c.tramp / 2 + 0.01) {
              h.state = "boing";
              h.vy = -1.3;
              boings++;
              const points = POINTS.boing * comboMultiplier(combo);
              score += points;
              pending.push({ type: "boing", x: h.x, y: h.y, points });
            } else {
              h.state = "plop";
              pending.push({ type: "plop", x: h.x, y: h.y });
            }
            version++;
          }
        } else if (h.state === "boing") {
          h.vy += 2.4 * dt;
          h.y += h.vy * dt;
          if (h.timer > 0.9) {
            chutes[i] = null;
            version++;
          }
        } else if (h.timer > 0.8) {
          chutes[i] = null;
          version++;
        }
      });
    },

    /**
     * A tap at (x, y): pops the balloon under it (the nearest one when
     * several overlap). Returns the event; a miss ({ type: "miss" }) breaks the combo.
     */
    popAt(x, y) {
      if (over) return null;
      let best = -1;
      let bestD = Infinity;
      balloons.forEach((b, i) => {
        if (!b) return;
        // The body, plus a little: small fingers on small balloons.
        const dx = (x - b.x) / (b.r * 1.3);
        const dy = (y - b.y) / (b.r * 1.5);
        const d = dx * dx + dy * dy;
        if (d <= 1 && d < bestD) {
          best = i;
          bestD = d;
        }
      });
      if (best < 0) {
        // Popping thin air breaks the combo.
        const broke = combo > 1 && t - lastPop <= COMBO_WINDOW;
        combo = 0;
        return { type: "miss", x, y, broke };
      }
      return burst(best);
    },

    /** Events since the last call (pop, grump, boing, plop, escape, over). */
    drain() {
      const out = pending;
      pending = [];
      return out;
    },
  };
}

/**
 * A test player: pops friendly balloons once they're well into view, a few
 * times a second, never on purpose a grumpy one. `aim` makes it wait for a
 * buddy balloon to be above the trampoline's path.
 */
export function autoPop(cfg, seed = 1, { rate = 3, aim = false, sloppy = 0 } = {}) {
  const g = createBalloonGame(cfg, seed);
  const rand = createRng(seed * 7 + 3);
  const dt = 1 / 30;
  let cool = 0;
  while (!g.over) {
    g.step(dt);
    cool -= dt;
    if (cool > 0) continue;
    const visible = g.balloons
      .filter((b) => b && b.y < g.aspect * 0.8 && b.y > 0.05)
      .sort((a, b) => a.y - b.y);
    let pick = visible.find((b) => b.kind === "gold") ?? visible.find((b) => b.kind !== "grump");
    if (aim) {
      const tr = g.trampoline;
      const good = visible.find(
        (b) => b.kind === "buddy" && Math.abs(b.x - tr.x) < tr.w / 2 && b.y > 0.3,
      );
      pick =
        visible.find((b) => b.kind === "gold") ?? good ?? visible.find((b) => b.kind === "plain");
    }
    if (pick) {
      const off = rand() < sloppy ? 0.3 : 0;
      g.popAt(pick.x + off, pick.y);
      cool = 1 / rate;
    }
  }
  return g.stats();
}
