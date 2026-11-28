/**
 * Shape Builder: rebuild a picture from coloured pieces. Each picture is cut
 * into connected pieces; drag them onto the outline (and, on later levels,
 * tap to turn them). Any arrangement that fills the outline wins.
 * Pure and seeded: the tests check every level's cut fills its picture.
 */
import { createRng, hashString } from "../../lib/random";
import { ceil5 } from "../timeStars";

export const PICTURES = {
  heart: [".##.##.", "#######", "#######", ".#####.", "..###..", "...#..."],
  house: ["..##..", ".####.", "######", "######", "##..##", "##..##"],
  rocket: ["..#..", ".###.", ".###.", ".###.", "#####", "#.#.#"],
  tree: ["..#..", ".###.", "#####", ".###.", "#####", "..#.."],
  boat: ["...#...", "..##...", ".###...", "#######", ".#####."],
  fish: [".###...", "#####.#", "#######", "#####.#", ".###..."],
  crown: ["#..#..#", "##.#.##", "#######", "#######", ".#####."],
  mushroom: [".####.", "######", "######", "..##..", "..##..", ".####."],
  cat: ["#.....#", "##...##", "#######", "#######", "#######", ".#####."],
  car: ["..###..", ".#####.", "#######", "#######", ".#...#."],
  icecream: [".###.", "#####", "#####", ".###.", ".###.", "..#..", "..#.."],
  duck: [".##...", "###...", ".##...", "######", "######", ".####."],
  castle: ["#.#.#.#", "#######", "#######", "##.#.##", "#######", "##...##", "##...##"],
  star: ["...#...", "..###..", "#######", ".#####.", "..###..", ".##.##.", "##...##"],
};

export const PIECE_COLOURS = [
  "#FF6FAE",
  "#FF9A3D",
  "#FFC93D",
  "#5ED38A",
  "#4FB6F0",
  "#9C7BFF",
  "#FF7A7A",
  "#3FD1C2",
  "#C38BFF",
  "#8FD14F",
];

const key = (x, y) => `${x},${y}`;

/** Picture rows → list of [x, y] cells. */
export function cellsOf(rows) {
  const out = [];
  rows.forEach((row, y) => [...row].forEach((ch, x) => ch === "#" && out.push([x, y])));
  return out;
}

/** Shifts cells so the top-left of their box is (0, 0). */
export function normalize(cells) {
  const mx = Math.min(...cells.map((c) => c[0]));
  const my = Math.min(...cells.map((c) => c[1]));
  return cells.map(([x, y]) => [x - mx, y - my]).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}

/** A quarter turn clockwise. */
export const rotate = (cells) => normalize(cells.map(([x, y]) => [-y, x]));

export const rotateTimes = (cells, k) => {
  let c = normalize(cells);
  for (let i = 0; i < ((k % 4) + 4) % 4; i++) c = rotate(c);
  return c;
};

/**
 * Cuts the picture into connected pieces of `min`–`max` cells.
 * @returns {[number, number][][]} pieces in board coordinates
 */
export function partition(rows, min, max, rand) {
  const all = cellsOf(rows);
  for (let attempt = 0; attempt < 400; attempt++) {
    const free = new Set(all.map(([x, y]) => key(x, y)));
    const nbrs = (x, y) =>
      [
        [x + 1, y],
        [x - 1, y],
        [x, y + 1],
        [x, y - 1],
      ].filter(([a, b]) => free.has(key(a, b)));
    const pieces = [];
    let ok = true;
    while (free.size) {
      // Start where the picture is tightest, so no lonely cells get left behind.
      const cells = [...free].map((k) => k.split(",").map(Number));
      const fewest = Math.min(...cells.map(([x, y]) => nbrs(x, y).length));
      const starts = cells.filter(([x, y]) => nbrs(x, y).length === fewest);
      const start = starts[Math.floor(rand() * starts.length)];
      const target = min + Math.floor(rand() * (max - min + 1));
      const piece = [start];
      free.delete(key(...start));
      while (piece.length < target) {
        const frontier = piece.flatMap(([x, y]) => nbrs(x, y));
        if (!frontier.length) break;
        const next = frontier[Math.floor(rand() * frontier.length)];
        free.delete(key(...next));
        piece.push(next);
      }
      if (piece.length < min) {
        ok = false;
        break;
      }
      pieces.push(piece);
    }
    if (ok) return pieces;
  }
  throw new Error("could not cut the picture");
}

/**
 * Builds a level: the picture, its pieces (shuffled; turned at random when
 * `rotate` is on) and the turns that undo each piece's starting rotation.
 */
export function makeLevel(name, picture, min, max, rotateOn, seed) {
  const rand = createRng(hashString(`shapes:${seed}`));
  const rows = PICTURES[picture];
  const cut = partition(rows, min, max, rand);
  const pieces = cut.map((cells, i) => {
    const turns = rotateOn ? Math.floor(rand() * 4) : 0;
    return {
      id: i,
      colour: PIECE_COLOURS[i % PIECE_COLOURS.length],
      cells: rotateOn ? rotateTimes(cells, turns) : normalize(cells),
      home: cells, // where it goes (one answer of maybe several)
      turns,
    };
  });
  for (let i = pieces.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [pieces[i], pieces[j]] = [pieces[j], pieces[i]];
  }
  return {
    name,
    picture,
    rows,
    cols: Math.max(...rows.map((r) => r.length)),
    height: rows.length,
    target: new Set(cellsOf(rows).map(([x, y]) => key(x, y))),
    pieces,
    rotate: rotateOn,
    goal: ceil5(pieces.length * (rotateOn ? 9 : 6) + 10),
  };
}

/** Cells a piece covers when its top-left box corner sits at (ox, oy). */
export const placedCells = (cells, ox, oy) => cells.map(([x, y]) => [x + ox, y + oy]);

/** Can the piece go at (ox, oy)? Inside the outline and not on another piece. */
export function canPlace(level, occupied, cells, ox, oy) {
  return placedCells(cells, ox, oy).every(
    ([x, y]) => level.target.has(key(x, y)) && !occupied.has(key(x, y)),
  );
}

/** Every outline cell covered? */
export const isComplete = (level, occupied) => [...level.target].every((k) => occupied.has(k));

export { key as cellKey };
