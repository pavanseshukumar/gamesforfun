import { driftFor, multiplierFor, pickKind, placeOrb, pointsFor } from "../src/games/tapRush/logic";
import { createRng } from "../src/lib/random";

describe("Tap Rush rules", () => {
  test("the multiplier climbs every five hits", () => {
    expect([0, 4, 5, 9, 10, 15].map(multiplierFor)).toEqual([1, 1, 2, 2, 3, 4]);
  });

  test("points: gold beats plain, frenzy doubles, grumps and clocks score nothing", () => {
    expect(pointsFor("orb", 1, false)).toBe(1);
    expect(pointsFor("golden", 1, false)).toBe(5);
    expect(pointsFor("orb", 5, false)).toBe(2);
    expect(pointsFor("orb", 5, true)).toBe(4);
    expect(pointsFor("grump", 9, true)).toBe(0);
    expect(pointsFor("clock", 9, true)).toBe(0);
  });

  test("no grumps or helpers in the first seconds, and none without extras", () => {
    const rand = createRng(4);
    for (let i = 0; i < 500; i++) {
      expect(["orb", "golden"]).toContain(pickKind(3, rand));
      expect(["orb", "golden"]).toContain(pickKind(25, rand, { extras: false }));
    }
  });

  test("later on every kind turns up, grumps more often than helpers", () => {
    const rand = createRng(9);
    const count = {};
    for (let i = 0; i < 4000; i++) {
      const k = pickKind(30, rand);
      count[k] = (count[k] ?? 0) + 1;
    }
    for (const k of ["orb", "golden", "grump", "clock", "frenzy"])
      expect(count[k]).toBeGreaterThan(0);
    expect(count.grump).toBeGreaterThan(count.clock);
    expect(count.orb).toBeGreaterThan(count.grump);
  });

  test("new orbs never overlap the ones on screen and stay inside the field", () => {
    const rand = createRng(1);
    const taken = [];
    for (let i = 0; i < 7; i++) {
      const spot = placeOrb(taken, 80, 340, 520, rand);
      expect(spot).not.toBeNull();
      for (const o of taken) expect(Math.hypot(o.x - spot.x, o.y - spot.y)).toBeGreaterThan(80);
      expect(spot.x).toBeGreaterThanOrEqual(46);
      expect(spot.x).toBeLessThanOrEqual(340 - 46);
      taken.push({ ...spot, size: 80 });
    }
    // A field with no room left gives up instead of stacking orbs.
    expect(placeOrb([{ x: 50, y: 50, size: 100 }], 90, 100, 100, rand)).toBeNull();
  });

  test("drifting starts late and keeps orbs inside the field", () => {
    const rand = createRng(3);
    expect(driftFor(5, 100, 100, 80, 340, 520, rand)).toEqual({ dx: 0, dy: 0 });
    let moved = 0;
    for (let i = 0; i < 200; i++) {
      const { dx, dy } = driftFor(40, 60, 60, 80, 340, 520, rand);
      if (dx || dy) moved++;
      expect(60 + dx).toBeGreaterThanOrEqual(46);
      expect(60 + dy).toBeGreaterThanOrEqual(46);
    }
    expect(moved).toBeGreaterThan(50);
  });
});
