/**
 * Balloon Pop Party challenge levels. Config keys understood by the game:
 *   duration (s) · lives · spawn (×) · speed (×) · grumps (share) · gold (chance)
 *   buddies (share) · tramp (width) · trampSpeed (×) · wind (×)
 * Metrics: score, popped (balloons), rescued (buddies freed), boings
 * (trampoline landings), combo (best run).
 */
import { BALLOON_DEFAULTS } from "./logic";

export { BALLOON_DEFAULTS };

export const BALLOON_LEVELS = [
  {
    name: "Pop Party",
    goal: "No grumps yet: pop all you can in 45 s",
    config: { duration: 45, grumps: 0 },
    metric: "popped",
    thresholds: [18, 30, 42],
  },
  {
    name: "Buddy Rescue",
    goal: "Lots of buddies need a hand down",
    config: { duration: 45, buddies: 0.75, grumps: 0.08 },
    metric: "rescued",
    thresholds: [12, 22, 32],
  },
  {
    name: "Boing Boing",
    goal: "Drop buddies onto the trampoline",
    config: { duration: 45, buddies: 0.7, tramp: 0.36 },
    metric: "boings",
    thresholds: [5, 10, 15],
  },
  {
    name: "Grumpy Skies",
    goal: "Lots of grumpy balloons: don't pop them!",
    config: { grumps: 0.32 },
    metric: "score",
    thresholds: [350, 650, 950],
  },
  {
    name: "Windy Day",
    goal: "The balloons wobble in the wind",
    config: { wind: 3.5, duration: 45 },
    metric: "popped",
    thresholds: [16, 28, 40],
  },
  {
    name: "Combo Craze",
    goal: "Keep popping to build a big combo",
    config: { spawn: 1.3 },
    metric: "combo",
    thresholds: [6, 10, 15],
  },
  {
    name: "Golden Hour",
    goal: "Gold balloons pop everything nearby",
    config: { gold: 0.18 },
    metric: "score",
    thresholds: [500, 900, 1300],
  },
  {
    name: "Tiny Trampoline",
    goal: "A small, speedy trampoline",
    config: { tramp: 0.2, trampSpeed: 1.6, buddies: 0.7 },
    metric: "boings",
    thresholds: [4, 8, 12],
  },
  {
    name: "Speedy Skies",
    goal: "Balloons zoom up fast!",
    config: { speed: 1.6, spawn: 1.3 },
    metric: "popped",
    thresholds: [28, 48, 66],
  },
  {
    name: "One Heart",
    goal: "One grumpy pop and it's over",
    config: { lives: 1, grumps: 0.25 },
    metric: "score",
    thresholds: [300, 600, 950],
  },
  {
    name: "Balloon Storm",
    goal: "The whole sky fills with balloons",
    config: { spawn: 1.9, speed: 1.3, grumps: 0.24, gold: 0.08 },
    metric: "score",
    thresholds: [700, 1300, 1900],
  },
];
