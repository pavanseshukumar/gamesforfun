import { LEVEL_COUNT, LEVEL_NAMES, LEVELS } from "../src/games/dominoes/levels";
import {
  createDominoWorld,
  DOMINO,
  layout,
  simulate,
  SPACING,
  slotsOf,
  starsForTries,
  WORLD,
} from "../src/games/dominoes/world";

const realSlots = (level) =>
  slotsOf(layout(level))
    .map((s, k) => (s.decoy ? -1 : k))
    .filter((k) => k >= 0);

describe("the domino model", () => {
  const line = { segs: [{ y: WORLD.ground, n: 6 }], slots: [] };

  test("a full line falls in order and rings the bell", () => {
    const w = createDominoWorld(line);
    w.push();
    const order = [];
    while (!w.rung && w.time < 10) {
      w.step();
      w.drain().forEach((e) => e.type === "clack" && order.push(e.index));
    }
    expect(w.rung).toBe(true);
    expect(order).toEqual([0, 1, 2, 3, 4, 5]);
  });

  test("nothing moves without a push", () => {
    const w = createDominoWorld(line);
    for (let i = 0; i < 180; i++) w.step();
    expect(w.fallen()).toBe(0);
    expect(w.pieces.every((p) => p.angle === 0)).toBe(true);
  });

  test("a one-domino gap stops the chain", () => {
    const gap = { segs: [{ y: WORLD.ground, n: 6 }], slots: [3] };
    const r = simulate(gap, new Set());
    expect(r.rung).toBe(false);
    expect(r.fallen).toBe(3);
  });

  test("dominoes lean on the next one and never pass through it", () => {
    const w = createDominoWorld(line);
    w.push();
    for (let i = 0; i < 300; i++) w.step();
    for (let i = 0; i < w.pieces.length - 1; i++) {
      const p = w.pieces[i];
      expect(p.state).toBe("lean");
      // Propped up by the next one, not flattened through it.
      expect(p.angle).toBeLessThan(Math.PI / 2 - 0.1);
      expect(p.angle).toBeLessThanOrEqual(w.pieces[i + 1].angle + 0.05);
    }
  });

  test("spacing: neighbours reach, a missing one doesn't", () => {
    expect(SPACING - DOMINO.w).toBeLessThan(DOMINO.h);
    expect(2 * SPACING - DOMINO.w).toBeGreaterThan(DOMINO.h);
  });

  test("stars for tries", () => {
    expect([1, 2, 3, 7].map(starsForTries)).toEqual([3, 2, 1, 1]);
  });
});

describe("every level", () => {
  test("has a name", () => {
    expect(LEVEL_NAMES).toHaveLength(LEVEL_COUNT);
    expect(LEVEL_COUNT).toBeGreaterThanOrEqual(10);
  });

  LEVELS.forEach((level, i) => {
    test(`level ${i + 1}: fits, and only the right dominoes ring the bell`, () => {
      const lay = layout(level);
      expect(lay.bell.x + 20).toBeLessThanOrEqual(WORLD.w);
      expect(lay.supply).toBeGreaterThan(0);
      const real = realSlots(level);
      expect(real).toHaveLength(lay.supply);
      // The answer works.
      expect(simulate(level, new Set(real)).rung).toBe(true);
      // Leaving out any one of them doesn't.
      for (const k of real) {
        expect(simulate(level, new Set(real.filter((q) => q !== k))).rung).toBe(false);
      }
      // Spending dominoes on decoys doesn't.
      const all = slotsOf(lay).map((_, k) => k);
      const decoys = all.filter((k) => !real.includes(k));
      if (decoys.length) {
        const swapped = new Set([...real.slice(1), decoys[0]]);
        expect(simulate(level, swapped).rung).toBe(false);
      }
      // And it stands still until pushed.
      expect(simulate(level, new Set(real), { push: false, maxSeconds: 3 }).fallen).toBe(0);
    });
  });
});
