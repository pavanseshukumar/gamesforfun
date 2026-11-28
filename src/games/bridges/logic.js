/**
 * Buddy Bridges: each island (a buddy's house) asks for a number of bridges.
 * Connect islands in straight lines across or down with one or two bridges;
 * bridges can't cross, and every island must end up joined together.
 * Pure and seeded: the generator builds a real bridge network, so every
 * level has a solution, and the checker accepts any solution.
 */
import { createRng, hashString } from "../../lib/random";
import { ceil5 } from "../timeStars";

const DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

export const pairKey = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`);

/** Cells strictly between islands a and b (they must share a row or column). */
export function between(islands, a, b) {
  const A = islands[a];
  const B = islands[b];
  if (A.x !== B.x && A.y !== B.y) return null;
  const cells = [];
  const dx = Math.sign(B.x - A.x);
  const dy = Math.sign(B.y - A.y);
  for (let x = A.x + dx, y = A.y + dy; x !== B.x || y !== B.y; x += dx, y += dy) cells.push([x, y]);
  return cells;
}

/** Does a bridge a–b cross any bridge already built? */
export function crosses(islands, bridges, a, b) {
  const path = between(islands, a, b);
  if (!path) return true;
  const horizontal = islands[a].y === islands[b].y;
  for (const [key, n] of Object.entries(bridges)) {
    if (!n) continue;
    const [p, q] = key.split("-").map(Number);
    if (p === a || p === b || q === a || q === b) continue;
    const other = between(islands, p, q);
    if ((islands[p].y === islands[q].y) === horizontal) continue; // parallel never cross
    if (other.some(([x, y]) => path.some(([u, v]) => u === x && v === y))) return true;
  }
  return false;
}

/** Islands a and b can be joined: in line, nothing in between, no crossing. */
export function canLink(islands, bridges, a, b) {
  if (a === b) return false;
  const path = between(islands, a, b);
  if (!path) return false;
  if (path.some(([x, y]) => islands.some((i) => i.x === x && i.y === y))) return false;
  return !crosses(islands, bridges, a, b);
}

/** Taps a link: 0 → 1 → 2 → 0 bridges. Returns new bridges, or null if not allowed. */
export function toggle(islands, bridges, a, b) {
  if (!canLink(islands, bridges, a, b)) return null;
  const k = pairKey(a, b);
  const n = ((bridges[k] ?? 0) + 1) % 3;
  const next = { ...bridges };
  if (n) next[k] = n;
  else delete next[k];
  return next;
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
export function makePuzzle(cols, rows, count, seed) {
  for (let attempt = 0; attempt < 200; attempt++) {
    const rand = createRng(hashString(`bridges:${seed}:${attempt}`));
    const islands = [{ x: Math.floor(rand() * cols), y: Math.floor(rand() * rows) }];
    const bridges = {};
    const occupied = (x, y) => islands.some((i) => i.x === x && i.y === y);
    const nearIsland = (x, y) =>
      DIRS.some(([dx, dy]) => islands.some((i) => i.x === x + dx && i.y === y + dy));
    const onBridge = (x, y) =>
      Object.keys(bridges).some((k) => {
        const [p, q] = k.split("-").map(Number);
        return between(islands, p, q).some(([u, v]) => u === x && v === y);
      });
    for (let tries = 0; islands.length < count && tries < 600; tries++) {
      const from = Math.floor(rand() * islands.length);
      const [dx, dy] = DIRS[Math.floor(rand() * 4)];
      const dist = 2 + Math.floor(rand() * 3);
      const x = islands[from].x + dx * dist;
      const y = islands[from].y + dy * dist;
      if (x < 0 || y < 0 || x >= cols || y >= rows) continue;
      if (occupied(x, y) || nearIsland(x, y) || onBridge(x, y)) continue;
      islands.push({ x, y });
      const to = islands.length - 1;
      if (!canLink(islands, bridges, from, to)) {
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
      if (bridges[pairKey(a, b)] || !canLink(islands, bridges, a, b)) continue;
      if (rand() < 0.5) bridges[pairKey(a, b)] = 1;
    }
    const d = degrees(islands, bridges);
    const out = islands.map((i, k) => ({ ...i, n: d[k] }));
    if (out.some((i) => i.n > 8)) continue;
    return { cols, rows, islands: out, solution: bridges };
  }
  throw new Error("could not build a bridges puzzle");
}

/** Seconds for 3 stars: about six seconds per island. */
export const goalFor = (count) => ceil5(count * 6 + 10);
