/**
 * Game library helpers: how many levels each game has, the player's progress
 * in it, and the sort orders for the All Games screen.
 */
import { hashString } from "../lib/random";
import { CHALLENGES } from "./challenges";
import { LEVEL_COUNT as BRIDGE_COUNT } from "./bridges/levels";
import { LEVEL_NAMES as LIGHT_LEVELS } from "./lights/levels";
import { LEVEL_NAMES as MAZE_LEVELS } from "./maze/levels";
import { LEVEL_COUNT as MIRROR_COUNT } from "./mirrors/levels";
import { LEVEL_NAMES as PAINT_LEVELS } from "./paint/levels";
import { LEVEL_NAMES as PIPE_LEVELS } from "./pipes/levels";
import { LEVEL_COUNT as SHAPE_COUNT } from "./shapes/levels";
import { LEVELS as SLIDER_LEVELS } from "./slider/levels";

const LEVEL_GAMES = {
  slider: SLIDER_LEVELS.length,
  maze: MAZE_LEVELS.length,
  pipes: PIPE_LEVELS.length,
  lights: LIGHT_LEVELS.length,
  paint: PAINT_LEVELS.length,
  bridges: BRIDGE_COUNT,
  shapes: SHAPE_COUNT,
  mirrors: MIRROR_COUNT,
};

/** Number of levels a game has (level games and challenge levels alike). */
export const levelCountFor = (gameId) => LEVEL_GAMES[gameId] ?? CHALLENGES[gameId]?.length ?? 0;

/** Every level in the app. */
export const totalLevelCount = (games) => games.reduce((n, g) => n + levelCountFor(g.id), 0);

/** The player's progress in one game, from the store's state. */
export function progressFor(game, { best = {}, plays = {}, levels = {}, lastPlayed = {} }) {
  const lv = Object.values(levels?.[game.id] ?? {});
  const count = levelCountFor(game.id);
  return {
    best: best[game.id] ?? null,
    plays: plays[game.id] ?? 0,
    stars: lv.reduce((n, l) => n + (l?.stars ?? 0), 0),
    maxStars: count * 3,
    cleared: lv.filter((l) => l?.stars > 0).length,
    levels: count,
    lastPlayed: lastPlayed?.[game.id] ?? 0,
    isNew: !(plays[game.id] > 0),
  };
}

/**
 * Today's spotlight picks for the Games tab: games the player hasn't tried come
 * first, then the ones played longest ago. Ties are shuffled by the day, so
 * the spotlight changes every day but stays put within one.
 */
export function spotlightFor(games, state, day, count = 3) {
  const seed = hashString(`spotlight:${day}`);
  return games
    .map((g) => ({
      g,
      played: (state.plays?.[g.id] ?? 0) > 0,
      last: state.lastPlayed?.[g.id] ?? 0,
      shuffle: (hashString(g.id) ^ seed) >>> 0,
    }))
    .sort((a, b) => a.played - b.played || a.last - b.last || a.shuffle - b.shuffle)
    .slice(0, count)
    .map((x) => x.g);
}

/** Games played before, most recent first. */
export const recentlyPlayed = (games, state, count = 8) =>
  games
    .filter((g) => (state.lastPlayed?.[g.id] ?? 0) > 0)
    .sort((a, b) => state.lastPlayed[b.id] - state.lastPlayed[a.id])
    .slice(0, count);

export const SORTS = [
  { id: "order", label: "Featured" },
  { id: "recent", label: "Recent" },
  { id: "az", label: "A–Z" },
];

/** Filters by category ("all" for everything) and sorts. Never mutates `games`. */
export function arrange(games, state, { category = "all", sort = "order" } = {}) {
  const list = games.filter((g) => category === "all" || g.category === category);
  if (sort === "az") return [...list].sort((a, b) => a.title.localeCompare(b.title));
  if (sort === "recent") {
    // Most recently played first; never-played games keep their featured order at the end.
    return list
      .map((g, i) => ({ g, i, t: state.lastPlayed?.[g.id] ?? 0 }))
      .sort((a, b) => b.t - a.t || a.i - b.i)
      .map((x) => x.g);
  }
  return list;
}
