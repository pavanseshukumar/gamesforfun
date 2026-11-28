/**
 * Buddy Bridges: each island (a buddy's house) asks for a number of bridges.
 * Connect islands in straight lines across or down (and, on diagonal levels,
 * at 45°) with one or two bridges; bridges can't cross, and every island must
 * end up joined together.
 * Pure and seeded: the generator builds a real bridge network, so every
 * level has a solution, and the checker accepts any solution.
 */
import { createRng, hashString } from "../../lib/random";
import { ceil5 } from "../timeStars";

const STRAIGHT = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
const DIAGONAL = [
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];
/** The directions a bridge may run in (diagonals only on diagonal levels). */
export const directionsFor = (diagonal) => (diagonal ? [...STRAIGHT, ...DIAGONAL] : STRAIGHT);

export const pairKey = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`);

/** Is the step from A to B along a row, a column or (if allowed) a 45° diagonal? */
const inLine = (A, B, diagonal) => {
  const dx = Math.abs(B.x - A.x);
  const dy = Math.abs(B.y - A.y);
  if (!dx && !dy) return false;
  return !dx || !dy || (diagonal && dx === dy);
};

/** Grid points strictly between islands a and b, or null if they aren't in line. */
export function between(islands, a, b, diagonal = true) {
  const A = islands[a];
  const B = islands[b];
  if (!inLine(A, B, diagonal)) return null;
  const cells = [];
  const dx = Math.sign(B.x - A.x);
  const dy = Math.sign(B.y - A.y);
  for (let x = A.x + dx, y = A.y + dy; x !== B.x || y !== B.y; x += dx, y += dy) cells.push([x, y]);
  return cells;
}

/** Do segments p1–p2 and p3–p4 cross (touching only at shared ends doesn't count)? */
function segmentsCross(p1, p2, p3, p4) {
  const o = (a, b, c) => Math.sign((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
  const d1 = o(p3, p4, p1);
  const d2 = o(p3, p4, p2);
  const d3 = o(p1, p2, p3);
  const d4 = o(p1, p2, p4);
  return d1 * d2 < 0 && d3 * d4 < 0;
}

/** Does a bridge a–b cross any bridge already built? (Diagonals can cross in mid-square.) */
export function crosses(islands, bridges, a, b) {
  for (const [key, n] of Object.entries(bridges)) {
    if (!n) continue;
    const [p, q] = key.split("-").map(Number);
    if (p === a || p === b || q === a || q === b) continue;
    if (segmentsCross(islands[a], islands[b], islands[p], islands[q])) return true;
  }
  return false;
}

/** Islands a and b can be joined: in line, nothing in between, no crossing. */
export function canLink(islands, bridges, a, b, diagonal = false) {
  if (a === b) return false;
  const path = between(islands, a, b, diagonal);
  if (!path) return false;
  if (path.some(([x, y]) => islands.some((i) => i.x === x && i.y === y))) return false;
  return !crosses(islands, bridges, a, b);
}

/** Taps a link: 0 → 1 → 2 → 0 bridges. Returns new bridges, or null if not allowed. */
export function toggle(islands, bridges, a, b, diagonal = false) {
  const k = pairKey(a, b);
  // A link that's already built can always be tapped again (to double or remove it).
  if (!bridges[k] && !canLink(islands, bridges, a, b, diagonal)) return null;
  if (bridges[k] && !between(islands, a, b, diagonal)) return null;
  const n = ((bridges[k] ?? 0) + 1) % 3;
  const next = { ...bridges };
  if (n) next[k] = n;
  else delete next[k];
  return next;
}

/**
 * Where island a can build next: the nearest island in each allowed
 * direction, if the way is clear (or a bridge to it is already there).
 * @returns {{ to: number, dx: number, dy: number, built: number }[]}
 */
export function linkable(islands, bridges, a, diagonal = false) {
  const A = islands[a];
  const out = [];
  for (const [dx, dy] of directionsFor(diagonal)) {
    let best = -1;
    let bestD = Infinity;
    islands.forEach((I, i) => {
      if (i === a) return;
      const ox = I.x - A.x;
      const oy = I.y - A.y;
      if (Math.sign(ox) !== dx || Math.sign(oy) !== dy) return;
      if (dx && dy ? Math.abs(ox) !== Math.abs(oy) : dx ? oy !== 0 : ox !== 0) return;
      const d = Math.max(Math.abs(ox), Math.abs(oy));
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    if (best < 0) continue;
    const built = bridges[pairKey(a, best)] ?? 0;
    if (built || canLink(islands, bridges, a, best, diagonal))
      out.push({ to: best, dx, dy, built });
  }
  return out;
}

/** Bridges at each island. */
export function degrees(islands, bridges) {
  const d = islands.map(() => 0);
  for (const [key, n] of Object.entries(bridges)) {
    const [a, b] = key.split("-").map(Number);
    d[a] += n;
    d[b] += n;
  }
  return d;
}

/** Every island has its number and they're all joined up. */
export function isSolved(islands, bridges) {
  const d = degrees(islands, bridges);
  if (d.some((v, i) => v !== islands[i].n)) return false;
  const adj = islands.map(() => []);
  for (const key of Object.keys(bridges)) {
    const [a, b] = key.split("-").map(Number);
    adj[a].push(b);
    adj[b].push(a);
  }
  const seen = new Set([0]);
  const stack = [0];
  while (stack.length)
    for (const n of adj[stack.pop()]) if (!seen.has(n)) seen.add(n) && stack.push(n);
  return seen.size === islands.length;
}

/**
 * Grows a bridge network from one island, then adds a few loops.
 * @returns {{ cols, rows, islands: {x, y, n}[], solution: object }}
 */
export function makePuzzle(cols, rows, count, seed, diagonal = false) {
  const dirs = directionsFor(diagonal);
  for (let attempt = 0; attempt < 200; attempt++) {
    const rand = createRng(hashString(`bridges:${seed}:${diagonal ? "d" : ""}${attempt}`));
    const islands = [{ x: Math.floor(rand() * cols), y: Math.floor(rand() * rows) }];
    const bridges = {};
    const occupied = (x, y) => islands.some((i) => i.x === x && i.y === y);
    // Keep houses apart (including diagonally) so every bridge is easy to see.
    const nearIsland = (x, y) =>
      directionsFor(true).some(([dx, dy]) => islands.some((i) => i.x === x + dx && i.y === y + dy));
    const onBridge = (x, y) =>
      Object.keys(bridges).some((k) => {
        const [p, q] = k.split("-").map(Number);
        return between(islands, p, q, true).some(([u, v]) => u === x && v === y);
      });
    for (let tries = 0; islands.length < count && tries < 600; tries++) {
      const from = Math.floor(rand() * islands.length);
      // Diagonal levels lean on diagonals, so they really show up.
      const [dx, dy] =
        diagonal && rand() < 0.5 ? dirs[4 + Math.floor(rand() * 4)] : dirs[Math.floor(rand() * 4)];
      const dist = 2 + Math.floor(rand() * (dx && dy ? 2 : 3));
      const x = islands[from].x + dx * dist;
      const y = islands[from].y + dy * dist;
      if (x < 0 || y < 0 || x >= cols || y >= rows) continue;
      if (occupied(x, y) || nearIsland(x, y) || onBridge(x, y)) continue;
      islands.push({ x, y });
      const to = islands.length - 1;
      if (!canLink(islands, bridges, from, to, diagonal)) {
        islands.pop();
        continue;
      }
      bridges[pairKey(from, to)] = rand() < 0.35 ? 2 : 1;
    }
    if (islands.length < count) continue;
    // A few extra links make loops (more than one way to think about it).
    for (let k = 0; k < count; k++) {
      const a = Math.floor(rand() * count);
      const b = Math.floor(rand() * count);
      if (bridges[pairKey(a, b)] || !canLink(islands, bridges, a, b, diagonal)) continue;
      if (rand() < 0.5) bridges[pairKey(a, b)] = 1;
    }
    const d = degrees(islands, bridges);
    const out = islands.map((i, k) => ({ ...i, n: d[k] }));
    if (out.some((i) => i.n > 8)) continue;
    // On diagonal levels, make sure the answer actually uses a diagonal.
    if (
      diagonal &&
      !Object.keys(bridges).some((k) => {
        const [p, q] = k.split("-").map(Number);
        return islands[p].x !== islands[q].x && islands[p].y !== islands[q].y;
      })
    )
      continue;
    return { cols, rows, islands: out, solution: bridges, diagonal };
  }
  throw new Error("could not build a bridges puzzle");
}

/** Seconds for 3 stars: about six seconds per island (a little more with diagonals). */
export const goalFor = (count, diagonal = false) => ceil5(count * (diagonal ? 7 : 6) + 10);

/** Adds one bridge a–b (up to two). Returns new bridges, or null if not allowed. */
export function addBridge(islands, bridges, a, b, diagonal = false) {
  const k = pairKey(a, b);
  const n = bridges[k] ?? 0;
  if (n >= 2) return null;
  if (!n && !canLink(islands, bridges, a, b, diagonal)) return null;
  return { ...bridges, [k]: n + 1 };
}

/** Removes the link `key` completely. */
export function removeBridge(bridges, key) {
  const next = { ...bridges };
  delete next[key];
  return next;
}

/**
 * Which house a swipe from house `a` is aiming at: the reachable house whose
 * direction is closest to the swipe (within 30°). (vx, vy) is the swipe in
 * grid units. Returns an island index or -1.
 */
export function targetFor(islands, bridges, a, vx, vy, diagonal = false) {
  const len = Math.hypot(vx, vy);
  if (len < 0.4) return -1;
  let best = -1;
  let bestCos = Math.cos(Math.PI / 6);
  for (const t of linkable(islands, bridges, a, diagonal)) {
    const c = (vx * t.dx + vy * t.dy) / (len * Math.hypot(t.dx, t.dy));
    if (c > bestCos) {
      bestCos = c;
      best = t.to;
    }
  }
  return best;
}

/**
 * The built link nearest to point (x, y) (grid units, house centres at whole
 * numbers), if it's within `reach`. Returns its key or null.
 */
export function bridgeAt(islands, bridges, x, y, reach = 0.3) {
  let best = null;
  let bestD = reach;
  for (const key of Object.keys(bridges)) {
    const [p, q] = key.split("-").map(Number);
    const A = islands[p];
    const B = islands[q];
    const dx = B.x - A.x;
    const dy = B.y - A.y;
    const t = Math.max(0, Math.min(1, ((x - A.x) * dx + (y - A.y) * dy) / (dx * dx + dy * dy)));
    // Not on the houses themselves.
    if (t * Math.hypot(dx, dy) < 0.4 || (1 - t) * Math.hypot(dx, dy) < 0.4) continue;
    const d = Math.hypot(x - (A.x + t * dx), y - (A.y + t * dy));
    if (d <= bestD) {
      bestD = d;
      best = key;
    }
  }
  return best;
}

/** The house at point (x, y) in grid units, or -1. */
export function islandAt(islands, x, y, reach = 0.45) {
  return islands.findIndex((i) => Math.hypot(i.x - x, i.y - y) <= reach);
}
