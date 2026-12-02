import { arrange, levelCountFor, progressFor, totalLevelCount } from "../src/games/library";
import { ARCADE, CATEGORIES } from "../src/games/registry";

describe("game library", () => {
  test("every arcade game has a known category and some levels (or plays endless)", () => {
    const ids = CATEGORIES.map((c) => c.id);
    for (const g of ARCADE) {
      expect(ids).toContain(g.category);
      if (g.endless) expect(levelCountFor(g.id)).toBe(0);
      else expect(levelCountFor(g.id)).toBeGreaterThan(0);
    }
    for (const c of ids) expect(ARCADE.some((g) => g.category === c)).toBe(true);
    expect(totalLevelCount(ARCADE)).toBeGreaterThanOrEqual(150);
  });

  test("progress counts stars and cleared levels", () => {
    const pipes = ARCADE.find((g) => g.id === "pipes");
    const p = progressFor(pipes, {
      best: { pipes: 4 },
      plays: { pipes: 2 },
      levels: { pipes: { 1: { stars: 3 }, 2: { stars: 1 }, 3: { stars: 0 } } },
    });
    expect(p).toMatchObject({ best: 4, plays: 2, stars: 4, cleared: 2, levels: 15, isNew: false });
    expect(p.maxStars).toBe(45);
    expect(progressFor(pipes, {}).isNew).toBe(true);
  });

  test("filters by category and sorts", () => {
    const puzzles = arrange(ARCADE, {}, { category: "puzzle" });
    expect(puzzles.length).toBeGreaterThan(0);
    expect(puzzles.every((g) => g.category === "puzzle")).toBe(true);

    const az = arrange(ARCADE, {}, { sort: "az" }).map((g) => g.title);
    expect(az).toEqual([...az].sort((a, b) => a.localeCompare(b)));

    const recent = arrange(ARCADE, { lastPlayed: { maze: 200, pipes: 100 } }, { sort: "recent" });
    expect(recent.slice(0, 2).map((g) => g.id)).toEqual(["maze", "pipes"]);
    expect(recent).toHaveLength(ARCADE.length);
  });

  test("the spotlight favours untried games, holds for a day and changes the next", () => {
    const { spotlightFor } = require("../src/games/library");
    const played = Object.fromEntries(ARCADE.slice(1).map((g, i) => [g.id, 1 + i]));
    const state = { plays: played, lastPlayed: played };
    // The one game never played leads, then the one played longest ago.
    expect(spotlightFor(ARCADE, state, "2026-12-01").map((g) => g.id)).toEqual([
      ARCADE[0].id,
      ARCADE[1].id,
      ARCADE[2].id,
    ]);
    const a = spotlightFor(ARCADE, {}, "2026-12-01");
    expect(spotlightFor(ARCADE, {}, "2026-12-01")).toEqual(a);
    expect(a).toHaveLength(3);
    const week = ["02", "03", "04", "05", "06"].map((d) =>
      spotlightFor(ARCADE, {}, `2026-12-${d}`),
    );
    expect(week.some((picks) => picks[0].id !== a[0].id)).toBe(true);
  });

  test("recently played lists played games, newest first", () => {
    const { recentlyPlayed } = require("../src/games/library");
    const r = recentlyPlayed(ARCADE, { lastPlayed: { maze: 5, pipes: 9, memory: 0 } });
    expect(r.map((g) => g.id)).toEqual(["pipes", "maze"]);
  });
});

describe("hidden games", () => {
  test("stay out of every list but keep their route", () => {
    const { ALL_GAMES, GAMES, getGame } = require("../src/games/registry");
    const { ACHIEVEMENTS } = require("../src/games/achievements");
    const hidden = ALL_GAMES.filter((g) => g.hidden).map((g) => g.id);
    expect(hidden).toContain("hop-across");
    for (const id of hidden) {
      expect(GAMES.some((g) => g.id === id)).toBe(false);
      expect(ARCADE.some((g) => g.id === id)).toBe(false);
      expect(getGame(id)).toBeTruthy();
      expect(ACHIEVEMENTS.some((a) => a.game === id)).toBe(false);
    }
  });
});
