import { getLevel, LEVEL_COUNT } from "../src/games/bridges/levels";
import { canLink, crosses, degrees, isSolved, pairKey, toggle } from "../src/games/bridges/logic";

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
        for (let t = 0; t < count; t++) b = toggle(l.islands, b, a, c);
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
