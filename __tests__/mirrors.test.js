import { getLevel, LEVEL_COUNT, LEVEL_NAMES } from "../src/games/mirrors/levels";
import {
  cellKey,
  isSolved,
  makeLevel,
  starsFor,
  tapMirror,
  trace,
} from "../src/games/mirrors/logic";

const room = (extra = {}) => ({
  cols: 4,
  rows: 4,
  source: { x: -1, y: 1, dir: "E" },
  walls: new Set(),
  lamps: [],
  ...extra,
});

describe("trace", () => {
  test("goes straight across an empty room", () => {
    const { path, end } = trace(room(), {});
    expect(path.map((p) => [p.x, p.y])).toEqual([
      [0, 1],
      [1, 1],
      [2, 1],
      [3, 1],
    ]);
    expect(end).toEqual({ x: 4, y: 1 });
  });

  test("/ turns an eastward beam north, \\ turns it south", () => {
    const up = trace(room(), { "1,1": "/" }).path.map((p) => cellKey(p.x, p.y));
    expect(up).toEqual(["0,1", "1,1", "1,0"]);
    const down = trace(room(), { "1,1": "\\" }).path.map((p) => cellKey(p.x, p.y));
    expect(down).toEqual(["0,1", "1,1", "1,2", "1,3"]);
  });

  test("walls stop the beam and buddies let it pass", () => {
    const l = room({ walls: new Set(["2,1"]), lamps: [[1, 1]] });
    const t = trace(l, {});
    expect(t.path.at(-1)).toMatchObject({ x: 2, y: 1 });
    expect(t.lit.has("1,1")).toBe(true);
    expect(isSolved(l, {})).toBe(true);
    expect(isSolved(room({ walls: new Set(["1,1"]), lamps: [[2, 1]] }), {})).toBe(false);
  });

  test("stops on a loop", () => {
    // A box of mirrors can trap the beam.
    const mirrors = { "1,1": "\\", "1,2": "/", "2,2": "\\", "2,1": "/" };
    const t = trace(room(), mirrors);
    expect(t.path.length).toBeLessThan(100);
  });
});

test("tapMirror flips only mirrors", () => {
  const m = { "1,1": "/" };
  expect(tapMirror(m, 1, 1)).toEqual({ "1,1": "\\" });
  expect(tapMirror(tapMirror(m, 1, 1), 1, 1)).toEqual(m);
  expect(tapMirror(m, 0, 0)).toBe(m);
});

test("starsFor", () => {
  expect(starsFor(2, 2)).toBe(3);
  expect(starsFor(5, 2)).toBe(2);
  expect(starsFor(6, 2)).toBe(1);
});

test("makeLevel is seeded", () => {
  const a = makeLevel(5, 5, { turns: 2, lamps: 2, decoys: 1, walls: 1 }, 7);
  const b = makeLevel(5, 5, { turns: 2, lamps: 2, decoys: 1, walls: 1 }, 7);
  expect(a.start).toEqual(b.start);
  expect(a.lamps).toEqual(b.lamps);
});

describe("every level", () => {
  test("has a name", () => {
    expect(LEVEL_NAMES).toHaveLength(LEVEL_COUNT);
    expect(LEVEL_COUNT).toBeGreaterThanOrEqual(12);
  });

  for (let i = 0; i < LEVEL_COUNT; i++) {
    test(`level ${i + 1} is fair`, () => {
      const l = getLevel(i);
      expect(isSolved(l, l.solution)).toBe(true);
      expect(isSolved(l, l.start)).toBe(false);
      expect(Object.keys(l.start).sort()).toEqual(Object.keys(l.solution).sort());
      expect(Object.keys(l.start).length).toBeGreaterThanOrEqual(l.par);
      const keys = new Set();
      for (const [x, y] of l.lamps) {
        expect(x >= 0 && y >= 0 && x < l.cols && y < l.rows).toBe(true);
        const k = cellKey(x, y);
        expect(l.walls.has(k)).toBe(false);
        expect(l.start[k]).toBeUndefined();
        keys.add(k);
      }
      expect(keys.size).toBe(l.lamps.length);
      for (const k of Object.keys(l.start)) expect(l.walls.has(k)).toBe(false);
      // Tapping each wrong mirror once solves it in `par` taps.
      let m = l.start;
      let taps = 0;
      for (const k of Object.keys(l.solution)) {
        if (m[k] !== l.solution[k]) {
          const [x, y] = k.split(",").map(Number);
          m = tapMirror(m, x, y);
          taps++;
        }
      }
      expect(isSolved(l, m)).toBe(true);
      expect(taps).toBeGreaterThanOrEqual(l.par);
    });
  }

  test("later levels are bigger", () => {
    const first = getLevel(0);
    const last = getLevel(LEVEL_COUNT - 1);
    expect(last.cols * last.rows).toBeGreaterThan(first.cols * first.rows);
    expect(last.lamps.length).toBeGreaterThan(first.lamps.length);
  });
});
