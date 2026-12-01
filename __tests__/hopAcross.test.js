import {
  autoHop,
  createHopWorld,
  diveOf,
  FLY_POINTS,
  GOLD_POINTS,
  HOP_DEFAULTS,
  HOP_S,
  ISLAND_EVERY,
  KIND,
  MAX_PADS,
  missionAt,
  padX,
  POSE_HEAD,
  POSE_SLOT,
  ROW_H,
  rowSpec,
  STEP_S,
  TURTLE_CYCLE,
  VIS_ROWS,
  W,
} from "../src/games/hopAcross/world";

const play = (cfg, seed, seconds = 90, brain = autoHop) => {
  const w = createHopWorld(cfg, seed);
  const events = [];
  for (let i = 0; i < seconds * 60 && !w.over; i++) {
    if (brain(w)) w.hop();
    events.push(...w.step());
  }
  return { w, events };
};

describe("Hop Across river", () => {
  test("rows are seeded: the same seed gives the same river", () => {
    expect(rowSpec(7, 13, HOP_DEFAULTS)).toEqual(rowSpec(7, 13, HOP_DEFAULTS));
    expect(rowSpec(7, 13, HOP_DEFAULTS)).not.toEqual(rowSpec(8, 13, HOP_DEFAULTS));
  });

  test("neighbouring moving rows drift opposite ways, and pads wrap around the river", () => {
    for (let r = 1; r < 60; r++) {
      const a = rowSpec(1, r, HOP_DEFAULTS);
      const b = rowSpec(1, r + 1, HOP_DEFAULTS);
      if (a.v && b.v) expect(Math.sign(a.v)).toBe(-Math.sign(b.v));
      expect(a.count).toBeGreaterThanOrEqual(1);
      expect(a.count).toBeLessThanOrEqual(MAX_PADS);
      for (let t = 0; t < 30; t += 0.7) {
        const x = padX(a, 0, t);
        expect(x).toBeGreaterThanOrEqual(-a.w);
        expect(x).toBeLessThan(W + a.w);
      }
    }
  });

  test("an island every few rows: full width, still, and never sinks", () => {
    for (const r of [ISLAND_EVERY, ISLAND_EVERY * 2, ISLAND_EVERY * 5]) {
      const s = rowSpec(3, r, HOP_DEFAULTS);
      expect(s.kind).toBe(KIND.ISLAND);
      expect(s.v).toBe(0);
      expect(s.sink).toBe(Infinity);
      for (const t of [0, 7.3, 41]) expect(padX(s, 0, t)).toBeCloseTo(W / 2);
    }
  });

  test("logs and turtles join the river further out, never at the start", () => {
    const kinds = (from, to) => {
      const out = new Set();
      for (let seed = 1; seed <= 6; seed++) {
        for (let r = from; r < to; r++) out.add(rowSpec(seed, r, HOP_DEFAULTS).kind);
      }
      return out;
    };
    expect([...kinds(1, 5)]).toEqual([KIND.PAD]);
    expect(kinds(5, 14).has(KIND.LOG)).toBe(true);
    expect(kinds(5, 14).has(KIND.TURTLE)).toBe(false);
    expect(kinds(14, 60).has(KIND.TURTLE)).toBe(true);
  });

  test("logs never sink; turtles bubble, dive and come back up", () => {
    let turtle = null;
    for (let r = 14; !turtle && r < 200; r++) {
      const s = rowSpec(2, r, HOP_DEFAULTS);
      if (s.kind === KIND.TURTLE) turtle = s;
      if (s.kind === KIND.LOG) expect(s.sink).toBe(Infinity);
    }
    const seen = new Set();
    for (let t = 0; t < TURTLE_CYCLE; t += 0.05) {
      const d = diveOf(turtle, 0, t);
      seen.add(d === 0 ? "up" : d >= 1 ? "under" : "bubbling");
    }
    expect([...seen].sort()).toEqual(["bubbling", "under", "up"]);
  });

  test("the river gets harder: smaller, faster pads that sink sooner", () => {
    const early = rowSpec(1, 1, HOP_DEFAULTS);
    let late = null;
    for (let r = 45; !late; r++) {
      const s = rowSpec(1, r, HOP_DEFAULTS);
      if (s.kind === KIND.PAD) late = s;
    }
    expect(late.w).toBeLessThan(early.w);
    expect(Math.abs(late.v)).toBeGreaterThan(Math.abs(early.v) * 0.9);
    expect(late.sink).toBeLessThan(early.sink);
  });

  test("standing still on the bank is safe; on a pad it isn't", () => {
    const { w } = play({}, 1, 10, () => false);
    expect(w.over).toBe(false);
    const { w: w2 } = play({}, 1, 30, (x) => x.row === 0 && autoHop(x));
    expect(w2.over).toBe(true);
    expect(["sank", "swept"]).toContain(w2.reason);
  });

  test("hopping into open water is a splash", () => {
    const w = createHopWorld({}, 3);
    // Wait for a moment when nothing is in front, then hop.
    let tries = 0;
    while (w.padUnder(1, w.frogX, w.time + HOP_S + STEP_S) >= 0 && tries++ < 2000) w.step();
    expect(w.hop()).toBe(true);
    const events = [];
    for (let i = 0; i < 40; i++) events.push(...w.step());
    expect(w.over).toBe(true);
    expect(w.reason).toBe("splash");
    expect(w.rows).toBe(0);
    expect(events.map((e) => e.type)).toContain("splash");
  });

  test("a careful player crosses many rows, rests on islands and clears missions", () => {
    const runs = [2, 5, 9, 14].map((seed) => play({}, seed, 120));
    for (const { w, events } of runs) {
      expect(w.rows).toBeGreaterThan(15);
      expect(events.filter((e) => e.type === "land").length).toBe(w.rows);
      expect(w.score).toBe(
        w.rows + (w.flies - w.golds) * FLY_POINTS + w.golds * GOLD_POINTS + w.bonus,
      );
      expect(w.missionsDone).toBe(events.filter((e) => e.type === "mission").length);
    }
    expect(runs.some(({ w }) => w.islands >= 1)).toBe(true);
    expect(Math.max(...runs.map(({ w }) => w.missionsDone))).toBeGreaterThanOrEqual(3);
  });

  test("missions repeat with bigger targets and bigger bonuses", () => {
    const first = missionAt(0);
    const again = missionAt(8);
    expect(again.stat).toBe(first.stat);
    expect(again.n).toBeGreaterThan(first.n);
    expect(again.bonus).toBeGreaterThan(first.bonus);
    for (let i = 0; i < 24; i++) expect(missionAt(i).text).toBeTruthy();
  });

  test("timed rounds end on the clock", () => {
    const { w } = play({ duration: 10 }, 1, 30);
    if (w.reason === "time") expect(w.time).toBeCloseTo(10, 0);
    expect(w.over).toBe(true);
  });

  test("poses have a fixed layout and the camera follows Hop", () => {
    const { w } = play({}, 2, 8);
    const p = w.poses();
    expect(p).toHaveLength(POSE_HEAD + VIS_ROWS * MAX_PADS * POSE_SLOT);
    expect(p[0]).toBeGreaterThan(0);
    expect(Math.abs(p[0] - w.row * ROW_H)).toBeLessThan(ROW_H);
  });
});
