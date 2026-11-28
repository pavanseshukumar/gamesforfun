import { getLevel, LEVEL_COUNT } from "../src/games/shapes/levels";
import {
  canPlace,
  cellKey,
  cellsOf,
  isComplete,
  normalize,
  PICTURES,
  placedCells,
  rotate,
  rotateTimes,
} from "../src/games/shapes/logic";

const connected = (cells) => {
  const set = new Set(cells.map(([x, y]) => cellKey(x, y)));
  const seen = new Set([cellKey(...cells[0])]);
  const stack = [cells[0]];
  while (stack.length) {
    const [x, y] = stack.pop();
    for (const [a, b] of [
      [x + 1, y],
      [x - 1, y],
      [x, y + 1],
      [x, y - 1],
    ]) {
      const k = cellKey(a, b);
      if (set.has(k) && !seen.has(k)) {
        seen.add(k);
        stack.push([a, b]);
      }
    }
  }
  return seen.size === cells.length;
};

describe("Shape Builder pieces", () => {
  test("four quarter turns bring a piece back", () => {
    const L = [
      [0, 0],
      [0, 1],
      [0, 2],
      [1, 2],
    ];
    expect(rotateTimes(L, 4)).toEqual(normalize(L));
    expect(rotate(L)).not.toEqual(normalize(L));
    expect(rotateTimes(L, 1)).toEqual(rotate(L));
  });

  test("pieces only go inside the outline and never on each other", () => {
    const l = getLevel(0);
    const p = l.pieces[0];
    const [hx, hy] = normalize(p.home).length
      ? [Math.min(...p.home.map((c) => c[0])), Math.min(...p.home.map((c) => c[1]))]
      : [0, 0];
    const cells = rotateTimes(p.cells, (4 - p.turns) % 4);
    expect(canPlace(l, new Set(), cells, hx, hy)).toBe(true);
    const occupied = new Set(placedCells(cells, hx, hy).map(([x, y]) => cellKey(x, y)));
    expect(canPlace(l, occupied, cells, hx, hy)).toBe(false);
    expect(canPlace(l, new Set(), cells, -5, -5)).toBe(false);
  });
});

describe("Shape Builder levels", () => {
  test("every picture has cells", () => {
    for (const rows of Object.values(PICTURES)) expect(cellsOf(rows).length).toBeGreaterThan(10);
  });

  test.each(Array.from({ length: LEVEL_COUNT }, (_, i) => [i + 1]))(
    "level %i's pieces fill its picture exactly",
    (n) => {
      const l = getLevel(n - 1);
      const occupied = new Set();
      for (const p of l.pieces) {
        expect(connected(p.home)).toBe(true);
        expect(p.cells.length).toBe(p.home.length);
        // Turning the piece back lands it on its home cells.
        const cells = rotateTimes(p.cells, (4 - p.turns) % 4);
        expect(cells).toEqual(normalize(p.home));
        const ox = Math.min(...p.home.map((c) => c[0]));
        const oy = Math.min(...p.home.map((c) => c[1]));
        expect(canPlace(l, occupied, cells, ox, oy)).toBe(true);
        placedCells(cells, ox, oy).forEach(([x, y]) => occupied.add(cellKey(x, y)));
      }
      expect(isComplete(l, occupied)).toBe(true);
      expect(occupied.size).toBe(l.target.size);
      if (!l.rotate) l.pieces.forEach((p) => expect(p.turns).toBe(0));
    },
  );
});
