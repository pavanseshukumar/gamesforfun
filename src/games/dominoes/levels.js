/**
 * Domino Dash levels. segs: runs of dominoes, left to right ({ y = floor, n }),
 * each domino SPACING apart; slots: chain indexes left empty for the player
 * to fill (they get exactly that many dominoes); decoys: extra slots on little
 * shelves that don't help. The tests check every level rings the bell with
 * the right slots filled, and not with any one missing.
 */
const G = 520; // the ground

export const LEVELS = [
  { name: "First Push", segs: [{ y: G, n: 10 }], slots: [5] },
  { name: "Two Gaps", segs: [{ y: G, n: 10 }], slots: [3, 7] },
  {
    name: "Which One?",
    segs: [{ y: G, n: 10 }],
    slots: [6],
    decoys: [{ x: 120, y: 400 }],
  },
  {
    name: "Big Gap",
    segs: [{ y: G, n: 10 }],
    slots: [4, 5, 6],
    decoys: [{ x: 300, y: 400 }],
  },
  {
    name: "Down the Stairs",
    segs: [
      { y: 440, n: 4 },
      { y: 480, n: 3 },
      { y: G, n: 3 },
    ],
    slots: [5],
  },
  {
    name: "Step Gap",
    segs: [
      { y: 440, n: 4 },
      { y: 480, n: 3 },
      { y: G, n: 3 },
    ],
    slots: [2, 8],
    decoys: [{ x: 200, y: 370 }],
  },
  {
    name: "Climb Up",
    segs: [
      { y: G, n: 4 },
      { y: G - 30, n: 3 },
      { y: G - 60, n: 3 },
    ],
    slots: [2, 6],
    decoys: [{ x: 90, y: 400 }],
  },
  {
    name: "Choose Wisely",
    segs: [{ y: G, n: 10 }],
    slots: [2, 5, 8],
    decoys: [
      { x: 110, y: 410 },
      { x: 260, y: 410 },
    ],
  },
  {
    name: "Hill Top",
    segs: [
      { y: G, n: 3 },
      { y: G - 30, n: 4 },
      { y: G, n: 3 },
    ],
    slots: [3, 7],
    decoys: [{ x: 60, y: 400 }],
  },
  {
    name: "Grand Cascade",
    segs: [
      { y: 400, n: 3 },
      { y: 440, n: 2 },
      { y: 480, n: 2 },
      { y: G, n: 3 },
    ],
    slots: [1, 3, 5, 8],
    decoys: [
      { x: 150, y: 300 },
      { x: 330, y: 380 },
    ],
  },
];

export const LEVEL_NAMES = LEVELS.map(({ name }) => ({ name }));
export const LEVEL_COUNT = LEVELS.length;
