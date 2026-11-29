import { starsFor } from "../src/games/challenges";
import { BALLOON_LEVELS } from "../src/games/balloons/levels";
import {
  autoPop,
  BALLOON_DEFAULTS,
  comboMultiplier,
  createBalloonGame,
  MAX_BALLOONS,
  POINTS,
} from "../src/games/balloons/logic";

const run = (g, seconds) => {
  for (let i = 0; i < seconds * 30; i++) g.step(1 / 30);
};
const first = (g, kind) => g.balloons.find((b) => b && b.kind === kind && b.y < g.aspect);

describe("balloons", () => {
  test("rise from the bottom and float away", () => {
    const g = createBalloonGame({ grumps: 0 }, 1);
    run(g, 2);
    const b = g.balloons.find(Boolean);
    expect(b).toBeTruthy();
    const y = b.y;
    run(g, 0.5);
    expect(b.y).toBeLessThan(y);
    expect(g.balloons.filter(Boolean).length).toBeLessThanOrEqual(MAX_BALLOONS);
  });

  test("popping a buddy balloon frees a parachuting buddy", () => {
    const g = createBalloonGame({ buddies: 1, grumps: 0, gold: 0 }, 2);
    run(g, 3);
    const b = first(g, "buddy");
    const ev = g.popAt(b.x, b.y);
    expect(ev).toMatchObject({ type: "pop", kind: "buddy", points: POINTS.buddy });
    expect(g.chutes.filter(Boolean)).toHaveLength(1);
    expect(g.stats().rescued).toBe(1);
    run(g, 12);
    expect(g.chutes.filter(Boolean)).toHaveLength(0);
  });

  test("a buddy that lands on the trampoline scores a boing", () => {
    const g = createBalloonGame({ buddies: 1, grumps: 0, gold: 0, tramp: 1, trampSpeed: 0 }, 3);
    run(g, 3);
    const b = first(g, "buddy");
    g.popAt(b.x, b.y);
    g.drain();
    run(g, 12);
    const events = g.drain().map((e) => e.type);
    expect(events).toContain("boing");
    expect(g.stats().boings).toBe(1);
  });

  test("grumpy balloons cost a heart and end the round at zero", () => {
    const g = createBalloonGame({ grumps: 1, gold: 0, lives: 2 }, 4);
    run(g, 3);
    let b = first(g, "grump");
    expect(g.popAt(b.x, b.y).type).toBe("grump");
    expect(g.lives).toBe(1);
    while (!first(g, "grump")) g.step(1 / 30);
    b = first(g, "grump");
    g.popAt(b.x, b.y);
    expect(g.over).toBe(true);
    expect(g.drain().map((e) => e.type)).toContain("over");
  });

  test("quick pops build a combo; a miss breaks it", () => {
    const g = createBalloonGame({ grumps: 0, gold: 0, spawn: 3 }, 5);
    run(g, 3);
    for (let i = 0; i < 3; i++) {
      const b = g.balloons.find((o) => o && o.y < g.aspect);
      g.popAt(b.x, b.y);
      g.step(0.1);
    }
    expect(g.combo).toBe(3);
    expect(g.popAt(-1, -1)).toMatchObject({ type: "miss", broke: true });
    expect(g.combo).toBe(0);
    expect(g.stats().combo).toBe(3);
  });

  test("combo multiplier", () => {
    expect([1, 3, 4, 8, 12, 40].map(comboMultiplier)).toEqual([1, 1, 2, 3, 4, 4]);
  });

  test("a gold balloon pops its neighbours", () => {
    const g = createBalloonGame({ gold: 0, grumps: 0, spawn: 4 }, 6);
    run(g, 4);
    const live = g.balloons.filter((b) => b && b.y < g.aspect);
    const gold = live[0];
    gold.kind = "gold";
    const near = live.filter((b) => b !== gold && Math.hypot(b.x - gold.x, b.y - gold.y) < 0.3);
    g.popAt(gold.x, gold.y);
    expect(g.stats().popped).toBe(1 + near.length);
  });

  test("the round ends when time runs out", () => {
    const g = createBalloonGame({ duration: 5 }, 7);
    run(g, 6);
    expect(g.over).toBe(true);
    expect(g.timeLeft).toBe(0);
  });

  test("is seeded", () => {
    expect(autoPop({}, 9)).toEqual(autoPop({}, 9));
  });
});

describe("challenge levels", () => {
  test.each(BALLOON_LEVELS.map((l, i) => [i + 1, l]))(
    "level %i: a slow, sloppy player earns a star",
    (_, level) => {
      const cfg = { ...BALLOON_DEFAULTS, ...level.config };
      for (const seed of [1, 2, 3]) {
        expect(
          starsFor(level, autoPop(cfg, seed, { rate: 1.5, sloppy: 0.25 })),
        ).toBeGreaterThanOrEqual(1);
      }
    },
  );

  test.each(BALLOON_LEVELS.map((l, i) => [i + 1, l]))(
    "level %i: a quick player earns more",
    (_, level) => {
      const cfg = { ...BALLOON_DEFAULTS, ...level.config };
      const best = Math.max(
        ...[1, 2, 3].map((s) => starsFor(level, autoPop(cfg, s, { rate: 3, aim: true }))),
      );
      expect(best).toBeGreaterThanOrEqual(2);
    },
  );
});
