import { challengesFor } from "./challenges";

/**
 * Where "play" goes for a game: games with challenge levels open their level
 * list first (which also offers Free play, the endless mode); the rest go
 * straight into the game. Use it everywhere a game is launched.
 */
export const playRoute = (game) => (challengesFor(game.id) ? `/levels/${game.id}` : game.route);

/** Same, for a plain route such as "/games/tap-rush" (e.g. a daily goal's target). */
export function playRouteFor(route) {
  const match = /^\/games\/([a-z-]+)$/.exec(route ?? "");
  return match && challengesFor(match[1]) ? `/levels/${match[1]}` : route;
}
