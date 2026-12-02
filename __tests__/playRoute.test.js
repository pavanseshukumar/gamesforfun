import { playRoute, playRouteFor } from "../src/games/playRoute";
import { challengesFor } from "../src/games/challenges";
import { ALL_GAMES } from "../src/games/registry";

describe("playRoute", () => {
  test("games with challenge levels open their level list first", () => {
    expect(playRoute({ id: "tap-rush", route: "/games/tap-rush" })).toBe("/levels/tap-rush");
  });

  test("games without challenge levels go straight in", () => {
    for (const game of ALL_GAMES.filter((g) => !challengesFor(g.id))) {
      expect(playRoute(game)).toBe(game.route);
    }
  });

  test("plain routes (daily goals) follow the same rule", () => {
    expect(playRouteFor("/games/memory")).toBe("/levels/memory");
    expect(playRouteFor("/games/daily")).toBe("/games/daily");
    expect(playRouteFor("/games/tap-rush?level=3")).toBe("/games/tap-rush?level=3");
  });
});
