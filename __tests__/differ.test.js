import { starsFor } from "../src/games/challenges";
import { DIFFER_LEVELS } from "../src/games/differ/levels";
import { DIFFER_DEFAULTS, diffPoints, hitDiff, KINDS, makePair } from "../src/games/differ/logic";
import { createRng } from "../src/lib/random";

const same = (a, b) =>
  a.variant === b.variant && a.hat === b.hat && a.mood === b.mood && a.gone === b.gone;

describe("Spot the Difference scenes", () => {
  test("the two scenes differ in exactly the listed spots", () => {
    for (const kinds of [KINDS, ["hat"], ["mood"], ["missing"], ["swap"]]) {
      const rand = createRng(kinds.length * 7);
      for (let round = 0; round < 10; round++) {
        const { base, changed, diffs } = makePair(round, rand, {
          ...DIFFER_DEFAULTS,
          kinds,
          diffs: 4,
        });
        expect(diffs).toHaveLength(4);
        expect(new Set(diffs.map((d) => d.i)).size).toBe(4);
        base.forEach((b, i) => {
          const isDiff = diffs.some((d) => d.i === i);
          expect(same(b, changed[i])).toBe(!isDiff);
          expect(changed[i].x).toBe(b.x);
        });
        diffs.forEach((d) => expect(kinds).toContain(d.kind));
      }
    }
  });

  test("taps near a difference find it; elsewhere they miss", () => {
    const { diffs } = makePair(0, createRng(3));
    const d = diffs[0];
    expect(hitDiff(diffs, [], d.x, d.y, 0.6)).toBe(0);
    expect(hitDiff(diffs, [0], d.x, d.y, 0.6)).not.toBe(0);
    expect(hitDiff(diffs, [], -1, -1, 0.6)).toBe(-1);
  });

  test("quick finds and streaks score more", () => {
    expect(diffPoints(1, 0)).toBeGreaterThan(diffPoints(7, 0));
    expect(diffPoints(3, 8)).toBeGreaterThan(diffPoints(3, 0));
    expect(diffPoints(60, 0)).toBe(10);
  });
});

describe("Spot the Difference levels", () => {
  test.each(DIFFER_LEVELS.map((l, i) => [i + 1, l]))("level %i is clearable", (n, level) => {
    const c = { ...DIFFER_DEFAULTS, ...level.config };
    const play = (every, missEvery) => {
      let t = 0;
      let found = 0;
      let scenes = 0;
      let score = 0;
      let streak = 0;
      let k = 0;
      let end = c.duration;
      while (true) {
        k++;
        if (missEvery && k % missEvery === 0) {
          end -= c.penalty;
          streak = 0;
        }
        t += every;
        if (t > end) break;
        found++;
        score += diffPoints(every, streak);
        streak++;
        if (found % c.diffs === 0) {
          scenes++;
          end += 5;
        }
      }
      return { found, scenes, score };
    };
    expect(starsFor(level, play(3, 0))).toBe(3);
    expect(starsFor(level, play(6, 5))).toBeGreaterThanOrEqual(1);
  });
});
