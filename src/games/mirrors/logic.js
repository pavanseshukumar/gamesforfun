/**
 * Mirror Lights: a torch shines a beam into the grid. Tap a mirror to flip it
 * between / and \. Light every sleeping buddy (the beam passes through them).
 * Walls stop the beam. Pure and seeded: the generator walks a real beam path,
 * places mirrors at its turns and buddies along it, then scrambles the
 * mirrors, so every level can be solved.
 */
import { createRng, hashString } from "../../lib/random";

export const DIRS = {
  E: [1, 0],
  W: [-1, 0],
  N: [0, -1],
  S: [0, 1],
};
/** How each mirror turns the beam. */
const BOUNCE = {
  "/": { E: "N", N: "E", W: "S", S: "W" },
  "\\": { E: "S", S: "E", W: "N", N: "W" },
};
const flip = (m) => (m === "/" ? "\\" : "/");
const key = (x, y) => `${x},${y}`;

/**
 * Follows the beam.
 * @param level { cols, rows, source: { x, y, dir }, walls: Set<key>, lamps: [x,y][] }
 * @param mirrors { [key]: "/" | "\\" }
 * @returns {{ path: {x, y}[], lit: Set<key>, end: { x, y } }}  path = cells the beam enters, in order
 */
export function trace(level, mirrors) {
  const lamps = new Set(level.lamps.map(([x, y]) => key(x, y)));
  const lit = new Set();
  const path = [];
  let { x, y, dir } = level.source;
  const seen = new Set();
  for (let guard = 0; guard < level.cols * level.rows * 4 + 4; guard++) {
    const [dx, dy] = DIRS[dir];
    x += dx;
    y += dy;
    if (x < 0 || y < 0 || x >= level.cols || y >= level.rows) break;
    const k = key(x, y);
    path.push({ x, y, dir });
    if (level.walls.has(k)) break;
    if (lamps.has(k)) lit.add(k);
    const state = `${k}:${dir}`;
    if (seen.has(state)) break; // a loop
    seen.add(state);
    if (mirrors[k]) dir = BOUNCE[mirrors[k]][dir];
  }
  return { path, lit, end: { x, y } };
}

export const isSolved = (level, mirrors) => trace(level, mirrors).lit.size === level.lamps.length;

/** Flips the mirror at (x, y). */
export function tapMirror(mirrors, x, y) {
  const k = key(x, y);
  if (!mirrors[k]) return mirrors;
  return { ...mirrors, [k]: flip(mirrors[k]) };
}

/**
 * Builds a level.
 * @returns {{ cols, rows, source, walls: Set, lamps, start: object, solution: object, par: number }}
 */
export function makeLevel(cols, rows, { turns, lamps: lampCount, decoys, walls: wallCount }, seed) {
  for (let attempt = 0; attempt < 300; attempt++) {
    const rand = createRng(hashString(`mirrors:${seed}:${attempt}`));
    const sy = Math.floor(rand() * rows);
    const source = { x: -1, y: sy, dir: "E" };
    const solution = {};
    const visited = new Set();
    const straight = []; // path cells without a mirror (lamps go here)
    let x = -1;
    let y = sy;
    let dir = "E";
    let placed = 0;
    let ok = true;
    for (let steps = 0; steps < cols * rows; steps++) {
      const [dx, dy] = DIRS[dir];
      x += dx;
      y += dy;
      if (x < 0 || y < 0 || x >= cols || y >= rows) break;
      const k = key(x, y);
      if (visited.has(k)) {
        ok = false;
        break;
      }
      visited.add(k);
      // Turn here? Not on the first cell, and only where the new way has room.
      if (placed < turns && steps > 0 && rand() < 0.45) {
        const options = (dir === "E" || dir === "W" ? ["N", "S"] : ["E", "W"]).filter((d) => {
          const [ex, ey] = DIRS[d];
          const nx = x + ex;
          const ny = y + ey;
          return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !visited.has(key(nx, ny));
        });
        if (options.length) {
          const nd = options[Math.floor(rand() * options.length)];
          solution[k] = BOUNCE["/"][dir] === nd ? "/" : "\\";
          dir = nd;
          placed++;
          continue;
        }
      }
      straight.push([x, y]);
    }
    if (!ok || placed < turns || straight.length < lampCount) continue;
    // Buddies sit on the path, spread out, the last one near the end.
    const lamps = [];
    const pool = [...straight];
    while (lamps.length < lampCount) {
      const i = lamps.length === 0 ? pool.length - 1 : Math.floor(rand() * pool.length);
      lamps.push(pool.splice(i, 1)[0]);
    }
    // Decoy mirrors and walls off the path.
    const free = [];
    for (let yy = 0; yy < rows; yy++)
      for (let xx = 0; xx < cols; xx++) if (!visited.has(key(xx, yy))) free.push([xx, yy]);
    for (let i = free.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [free[i], free[j]] = [free[j], free[i]];
    }
    const full = { ...solution };
    free.slice(0, decoys).forEach(([fx, fy]) => {
      full[key(fx, fy)] = rand() < 0.5 ? "/" : "\\";
    });
    const walls = new Set(free.slice(decoys, decoys + wallCount).map(([fx, fy]) => key(fx, fy)));
    const level = { cols, rows, source, walls, lamps };
    if (!isSolved(level, full)) continue;
    // Scramble: flip some mirrors so it starts unsolved.
    const start = { ...full };
    let flips = 0;
    for (const k of Object.keys(start)) {
      if (rand() < 0.6) {
        start[k] = flip(start[k]);
        flips++;
      }
    }
    if (isSolved(level, start) || flips === 0) continue;
    // Par: how many of the path's mirrors start the wrong way round.
    const par = Object.keys(solution).filter((k) => start[k] !== solution[k]).length;
    return { ...level, start, solution: full, par: Math.max(1, par) };
  }
  throw new Error("could not build a mirrors level");
}

/** 3 stars at or under par taps, 2 within three more, otherwise 1. */
export function starsFor(taps, par) {
  if (taps <= par) return 3;
  if (taps <= par + 3) return 2;
  return 1;
}

export { key as cellKey };
