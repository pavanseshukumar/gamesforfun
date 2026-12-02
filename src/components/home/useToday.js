import { router } from "expo-router";
import { useEffect, useMemo, useState } from "react";

import { BONUS_XP, GOAL_XP, goalPlay, goalProgress, goalsFor } from "../../games/goals";
import { playRouteFor } from "../../games/playRoute";
import { getGame } from "../../games/registry";
import { haptic } from "../../lib/haptics";
import { dayKey } from "../../lib/progress";
import { sfx } from "../../lib/sound";
import { useGameStore } from "../../store/useGameStore";

const EMPTY = [];

/** A short name for goals that aren't tied to one game. */
const TYPE_NAMES = {
  rounds: "Play time",
  variety: "Explorer",
  levels: "Level up",
  perfect: "Star hunter",
};

/**
 * Today's adventure as data: the day's goals as quests (the daily puzzle has its own card)
 * (`{ key, title, goal, meta, progress, target, game, icon, state, onPlay, onClaim }`,
 * state open | ready | claimed), the bonus gift, the next thing to do, and a
 * toast for XP just claimed.
 */
export default function useToday() {
  const day = dayKey();
  const goals = useMemo(() => goalsFor(day), [day]);
  const stats = useGameStore((s) => s.goalStats);
  const claims = useGameStore((s) => s.goalClaims);
  const claimGoal = useGameStore((s) => s.claimGoal);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    if (!toast) return undefined;
    const id = setTimeout(() => setToast(null), 1800);
    return () => clearTimeout(id);
  }, [toast]);

  const today = claims?.day === day ? claims : null;
  const claimed = today?.ids ?? EMPTY;

  const play = (route) => {
    haptic.tap();
    sfx("select");
    router.push(playRouteFor(route));
  };
  const claim = (id) => {
    const res = claimGoal(id);
    if (!res) return;
    haptic.success();
    sfx(res.levelUp ? "levelup" : "star");
    setToast(res.levelUp ? `+${res.xpGained} XP · Level ${res.levelUp}!` : `+${res.xpGained} XP`);
  };

  const quests = goals.map((g) => {
    const progress = Math.min(goalProgress(g, stats, day), g.target);
    const target = goalPlay(g, stats, day);
    const game = getGame(target.gameId);
    const state = claimed.includes(g.id) ? "claimed" : progress >= g.target ? "ready" : "open";
    const named = g.game && game ? game.title : null;
    // "Score 15 in Bounce Buddy" → title "Bounce Buddy", goal "Score 15".
    const goal = named
      ? g.text.replace(` in ${named}`, "").replace(` ${named}`, "").replace(`${named} `, "")
      : g.text;
    return {
      key: g.id,
      title: named ?? TYPE_NAMES[g.type] ?? "Today's goal",
      goal,
      meta:
        state === "claimed"
          ? `+${GOAL_XP} XP earned`
          : state === "ready"
            ? "Done! Claim your XP"
            : g.target === 1
              ? "Not done yet"
              : `${progress} of ${g.target}`,
      progress,
      target: g.target,
      game,
      icon: null,
      state,
      onPlay: () => play(target.route),
      onClaim: () => claim(g.id),
    };
  });
  const goalsDone = claimed.length >= goals.length;
  const gift = {
    xp: BONUS_XP,
    state: today?.bonus ? "claimed" : goalsDone ? "ready" : "locked",
    onClaim: () => claim("bonus"),
  };

  const done = quests.filter((q) => q.state === "claimed").length;
  // The one next thing: claim what's ready first, then play what's open, then the gift.
  const ready = quests.find((q) => q.state === "ready");
  const open = quests.find((q) => q.state === "open");
  const next = ready
    ? { label: `Claim +${GOAL_XP} XP`, icon: "sparkles", detail: ready.title, run: ready.onClaim }
    : open
      ? { label: "Continue", icon: "play", detail: open.title, run: open.onPlay }
      : gift.state === "ready"
        ? { label: `Open gift +${BONUS_XP}`, icon: "gift", detail: "Bonus gift", run: gift.onClaim }
        : null;

  return { quests, gift, done, total: quests.length, next, toast };
}
