import { getLevel, LEVEL_COUNT } from "../src/games/bridges/levels";
import {
  addBridge,
  bridgeAt,
  canLink,
  crosses,
  degrees,
  islandAt,
  isSolved,
  linkable,
  pairKey,
  removeBridge,
  targetFor,
  toggle,
} from "../src/games/bridges/logic";

// A plus shape: centre (2,2) with islands up, down, left and right.
const plus = [
  { x: 2, y: 2, n: 4 },
  { x: 2, y: 0, n: 1 },
  { x: 2, y: 4, n: 1 },
  { x: 0, y: 2, n: 1 },
  { x: 4, y: 2, n: 1 },
];

describe("Buddy Bridges rules", () => {
  test("taps cycle a link through 1, 2 and 0 bridges", () => {
    let b = toggle(plus, {}, 0, 1);
    expect(b[pairKey(0, 1)]).toBe(1);
    b = toggle(plus, b, 1, 0);
    expect(b[pairKey(0, 1)]).toBe(2);
    b = toggle(plus, b, 0, 1);
    expect(b[pairKey(0, 1)]).toBeUndefined();
  });

  test("islands must be in line with nothing between them", () => {
    expect(canLink(plus, {}, 1, 3)).toBe(false); // diagonal
    expect(canLink(plus, {}, 1, 2)).toBe(false); // the centre island is in the way
    expect(toggle(plus, {}, 1, 3)).toBeNull();
  });

  test("bridges can't cross", () => {
    const isl = [
      { x: 0, y: 2, n: 1 },
      { x: 4, y: 2, n: 1 },
      { x: 2, y: 0, n: 1 },
      { x: 2, y: 4, n: 1 },
    ];
    const across = toggle(isl, {}, 0, 1);
    expect(crosses(isl, across, 2, 3)).toBe(true);
    expect(toggle(isl, across, 2, 3)).toBeNull();
  });

  test("solved needs every number met and everything joined", () => {
    const b = [1, 2, 3, 4].reduce((acc, k) => toggle(plus, acc, 0, k), {});
    expect(degrees(plus, b)).toEqual([4, 1, 1, 1, 1]);
    expect(isSolved(plus, b)).toBe(true);
    // Two separate pairs meet their numbers but aren't joined.
    const pairs = [
      { x: 0, y: 0, n: 1 },
      { x: 2, y: 0, n: 1 },
      { x: 0, y: 3, n: 1 },
      { x: 2, y: 3, n: 1 },
    ];
    const split = toggle(pairs, toggle(pairs, {}, 0, 1), 2, 3);
    expect(isSolved(pairs, split)).toBe(false);
  });
});

describe("Buddy Bridges diagonals", () => {
  // A square of four houses: corners joined across and down, plus both diagonals.
  const square = [
    { x: 0, y: 0, n: 1 },
    { x: 3, y: 0, n: 1 },
    { x: 0, y: 3, n: 1 },
    { x: 3, y: 3, n: 1 },
  ];

  test("diagonal bridges only on diagonal levels, and only at 45°", () => {
    expect(canLink(square, {}, 0, 3)).toBe(false);
    expect(canLink(square, {}, 0, 3, true)).toBe(true);
    const skew = [
      { x: 0, y: 0, n: 1 },
      { x: 2, y: 1, n: 1 },
    ];
    expect(canLink(skew, {}, 0, 1, true)).toBe(false);
  });

  test("two diagonals can't cross in the middle, and a diagonal can't cross a straight one", () => {
    const one = toggle(square, {}, 0, 3, true);
    expect(crosses(square, one, 1, 2)).toBe(true);
    expect(toggle(square, one, 1, 2, true)).toBeNull();
    const plus = [
      { x: 0, y: 0, n: 1 },
      { x: 2, y: 2, n: 1 },
      { x: 0, y: 2, n: 1 },
      { x: 2, y: 0, n: 1 },
      { x: 1, y: 4, n: 1 },
    ];
    // (0,2)-(2,0) and (0,0)-(2,2) cross between grid points.
    expect(crosses(plus, toggle(plus, {}, 0, 1, true), 2, 3)).toBe(true);
  });

  test("an island can't be jumped over on a diagonal", () => {
    const line = [
      { x: 0, y: 0, n: 1 },
      { x: 2, y: 2, n: 2 },
      { x: 4, y: 4, n: 1 },
    ];
    expect(canLink(line, {}, 0, 2, true)).toBe(false);
    expect(canLink(line, {}, 0, 1, true)).toBe(true);
  });

  test("linkable shows the nearest house in each open direction", () => {
    const plus = [
      { x: 2, y: 2, n: 4 },
      { x: 2, y: 0, n: 1 },
      { x: 4, y: 2, n: 1 },
      { x: 0, y: 0, n: 1 },
      { x: 4, y: 4, n: 1 },
      { x: 2, y: 4, n: 1 },
    ];
    const straight = linkable(plus, {}, 0)
      .map((l) => l.to)
      .sort();
    expect(straight).toEqual([1, 2, 5]);
    const all = linkable(plus, {}, 0, true)
      .map((l) => l.to)
      .sort();
    expect(all).toEqual([1, 2, 3, 4, 5]);
    // A built bridge stays in the list (so it can be doubled or removed) and says so.
    const b = toggle(plus, {}, 0, 3, true);
    expect(linkable(plus, b, 0, true).find((l) => l.to === 3).built).toBe(1);
    // Building 1–2 diagonally-adjacent never blocks: but a crossing does.
    const cross = [
      { x: 0, y: 0, n: 1 },
      { x: 2, y: 2, n: 1 },
      { x: 2, y: 0, n: 1 },
      { x: 0, y: 2, n: 1 },
    ];
    const built = toggle(cross, {}, 0, 1, true);
    expect(linkable(cross, built, 2, true).map((l) => l.to)).not.toContain(3);
  });
});

describe("Buddy Bridges swipes and taps", () => {
  const plus = [
    { x: 2, y: 2, n: 4 },
    { x: 2, y: 0, n: 1 },
    { x: 4, y: 2, n: 1 },
    { x: 0, y: 0, n: 1 },
    { x: 4, y: 4, n: 1 },
  ];

  test("a swipe aims at the reachable house in its direction", () => {
    expect(targetFor(plus, {}, 0, 0, -1.6)).toBe(1); // up
    expect(targetFor(plus, {}, 0, 1.2, 0.2)).toBe(2); // right, a bit wobbly
    expect(targetFor(plus, {}, 0, -1, -1)).toBe(-1); // diagonal not allowed here
    expect(targetFor(plus, {}, 0, -1, -1, true)).toBe(3);
    expect(targetFor(plus, {}, 0, 1, 1.05, true)).toBe(4);
    expect(targetFor(plus, {}, 0, 0.1, 0.1, true)).toBe(-1); // too short
    expect(targetFor(plus, {}, 0, -1, 0, true)).toBe(-1); // nobody to the left
  });

  test("swipes add one bridge at a time, up to two", () => {
    let b = addBridge(plus, {}, 0, 1);
    expect(b[pairKey(0, 1)]).toBe(1);
    b = addBridge(plus, b, 1, 0);
    expect(b[pairKey(0, 1)]).toBe(2);
    expect(addBridge(plus, b, 0, 1)).toBeNull();
    expect(addBridge(plus, {}, 0, 3)).toBeNull(); // diagonal on a straight level
  });

  test("a tap on a bridge finds it, and removing takes the whole link", () => {
    const b = addBridge(plus, addBridge(plus, {}, 0, 2), 0, 2);
    expect(bridgeAt(plus, b, 3, 2.1)).toBe(pairKey(0, 2));
    expect(bridgeAt(plus, b, 3, 3)).toBeNull(); // too far away
    expect(bridgeAt(plus, b, 2.1, 2)).toBeNull(); // that's the house, not the bridge
    expect(removeBridge(b, pairKey(0, 2))).toEqual({});
  });

  test("taps near a house find it", () => {
    expect(islandAt(plus, 2.2, 1.9)).toBe(0);
    expect(islandAt(plus, 3, 3)).toBe(-1);
  });
});

describe("Buddy Bridges levels", () => {
  test.each(Array.from({ length: LEVEL_COUNT }, (_, i) => [i + 1]))(
    "level %i has a real solution",
    (n) => {
      const l = getLevel(n - 1);
      expect(isSolved(l.islands, l.solution)).toBe(true);
      // Rebuild the answer by tapping, so it's reachable in the game.
      let b = {};
      for (const [k, count] of Object.entries(l.solution)) {
        const [a, c] = k.split("-").map(Number);
        for (let t = 0; t < count; t++) b = toggle(l.islands, b, a, c, l.diagonal);
        expect(b).not.toBeNull();
      }
      expect(isSolved(l.islands, b)).toBe(true);
      l.islands.forEach((i) => {
        expect(i.x).toBeLessThan(l.cols);
        expect(i.y).toBeLessThan(l.rows);
        expect(i.n).toBeGreaterThan(0);
        expect(i.n).toBeLessThanOrEqual(8);
      });
      expect(l.goal % 5).toBe(0);
    },
  );
});

describe("Buddy Bridges cross-check: every level plays through with real swipes and taps", () => {
  const levels = Array.from({ length: LEVEL_COUNT }, (_, i) => getLevel(i));

  test.each(levels.map((l, i) => [i + 1, l]))(
    "level %i: houses are spaced out, the answer never crosses, and swipes rebuild it",
    (n, l) => {
      // Houses sit on the grid, never on top of or right next to each other.
      l.islands.forEach((a, i) =>
        l.islands.forEach((b, j) => {
          if (i < j)
            expect(Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y))).toBeGreaterThanOrEqual(2);
        }),
      );
      // No two links in the answer cross.
      const keys = Object.keys(l.solution);
      keys.forEach((k) => {
        const [a, b] = k.split("-").map(Number);
        const others = Object.fromEntries(
          keys.filter((o) => o !== k).map((o) => [o, l.solution[o]]),
        );
        expect(crosses(l.islands, others, a, b)).toBe(false);
      });
      // Swipe each link from its first house straight at the other.
      let built = {};
      for (const [k, count] of Object.entries(l.solution)) {
        const [a, b] = k.split("-").map(Number);
        const vx = l.islands[b].x - l.islands[a].x;
        const vy = l.islands[b].y - l.islands[a].y;
        for (let t = 0; t < count; t++) {
          // A short, wobbly swipe toward the house is enough.
          const len = Math.hypot(vx, vy);
          const aim = targetFor(
            l.islands,
            built,
            a,
            (vx / len) * 0.8 + 0.08,
            (vy / len) * 0.8,
            l.diagonal,
          );
          expect(aim).toBe(b);
          built = addBridge(l.islands, built, a, aim, l.diagonal);
          expect(built).not.toBeNull();
        }
      }
      expect(isSolved(l.islands, built)).toBe(true);
      // Every bridge can be tapped at its middle, and removing one un-solves the level.
      for (const k of Object.keys(built)) {
        const [a, b] = k.split("-").map(Number);
        const mx = (l.islands[a].x + l.islands[b].x) / 2;
        const my = (l.islands[a].y + l.islands[b].y) / 2;
        expect(bridgeAt(l.islands, built, mx, my, 0.35)).toBe(k);
        expect(isSolved(l.islands, removeBridge(built, k))).toBe(false);
      }
      // A third bridge on any link is refused.
      const [k0] = Object.keys(built);
      const [a0, b0] = k0.split("-").map(Number);
      const maxed = { ...built, [k0]: 2 };
      expect(addBridge(l.islands, maxed, a0, b0, l.diagonal)).toBeNull();
    },
  );

  test("straight levels never accept a diagonal swipe", () => {
    levels
      .filter((l) => !l.diagonal)
      .forEach((l) => {
        l.islands.forEach((_, a) => {
          linkable(l.islands, {}, a, false).forEach((t) => expect(t.dx && t.dy).toBeFalsy());
        });
      });
  });
});
