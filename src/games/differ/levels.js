/**
 * Spot the Difference challenge levels. Config keys understood by the game:
 *   duration (s) · crowd · growth · maxCrowd · diffs (per scene) · kinds · hats (0–1) · penalty
 * Metrics: found (differences), scenes (cleared), score.
 */
import { DIFFER_DEFAULTS } from "./logic";

export { DIFFER_DEFAULTS };

export const DIFFER_LEVELS = [
  {
    name: "Look Closely",
    goal: "Three big changes per scene",
    config: { crowd: 5, diffs: 3, kinds: ["swap", "missing"] },
    metric: "found",
    thresholds: [6, 12, 18],
  },
  {
    name: "Hat Swap",
    goal: "Only hats change: who changed theirs?",
    config: { kinds: ["hat"], hats: 0.6 },
    metric: "found",
    thresholds: [6, 11, 16],
  },
  {
    name: "Who's Missing?",
    goal: "Some buddies have wandered off",
    config: { kinds: ["missing"], diffs: 3 },
    metric: "found",
    thresholds: [6, 12, 18],
  },
  {
    name: "Funny Faces",
    goal: "Faces and arms change: the trickiest",
    config: { kinds: ["mood"], crowd: 6 },
    metric: "found",
    thresholds: [4, 8, 12],
  },
  {
    name: "Five Changes",
    goal: "Find five differences each time",
    config: { diffs: 5, kinds: ["hat", "swap", "missing", "mood"] },
    metric: "scenes",
    thresholds: [1, 3, 5],
  },
  {
    name: "Crowded",
    goal: "Busy scenes from the start",
    config: { crowd: 11, growth: 1 },
    metric: "found",
    thresholds: [6, 11, 16],
  },
  {
    name: "Quick Eyes",
    goal: "45 seconds, wrong taps cost 5",
    config: { duration: 45, penalty: 5 },
    metric: "score",
    thresholds: [80, 180, 300],
  },
  {
    name: "Everything Changes",
    goal: "Every kind of change at once",
    config: { kinds: ["hat", "swap", "missing", "mood"], diffs: 4, crowd: 9 },
    metric: "found",
    thresholds: [6, 12, 18],
  },
  {
    name: "Detective",
    goal: "Big crowds, subtle changes, two minutes",
    config: { duration: 120, crowd: 10, diffs: 5, kinds: ["hat", "mood", "missing"] },
    metric: "score",
    thresholds: [150, 300, 480],
  },
];
