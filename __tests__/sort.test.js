import { getLevel, LEVEL_COUNT } from "../src/games/sort/levels";
import {
  CAPACITY,
  canPour,
  isSorted,
  makePuzzle,
  pour,
  solve,
  starsFor,
} from "../src/games/sort/logic";

describe("Sort the Snacks rules", () => {
  test("pours the whole same-coloured top run, as much as fits", () => {
    const jars = [[0, 1, 1], [2, 1], []];
    expect(pour(jars, 0, 1)).toEqual([[0], [2, 1, 1, 1], []]);
    expect(pour(jars, 0, 2)).toEqual([[0], [2, 1], [1, 1]]);
    // Only one fits in a jar with one space left.
    expect(
      pour(
        [
          [1, 1, 1],
          [0, 0, 1],
        ],
        0,
        1,
      ),
    ).toEqual([
      [1, 1],
      [0, 0, 1, 1],
    ]);
  });

  test("can't pour onto a different colour, a full jar, itself or from empty", () => {
    expect(canPour([[0], [1]], 0, 1)).toBe(false);
    expect(canPour([[0], [0, 0, 0, 0]], 0, 1)).toBe(false);
    expect(canPour([[0], []], 0, 0)).toBe(false);
    expect(canPour([[], [0]], 0, 1)).toBe(false);
    expect(pour([[0], [1]], 0, 1)).toBeNull();
  });

  test("sorted means every jar is empty or full of one colour", () => {
    expect(isSorted([[0, 0, 0, 0], [], [1, 1, 1, 1]])).toBe(true);
    expect(isSorted([[0, 0, 0], [0], [1, 1, 1, 1]])).toBe(false);
  });

  test("the solver's answer really sorts the jars", () => {
    const { jars } = makePuzzle(5, 2, 9);
    const steps = solve(jars);
    let j = jars;
    for (const [f, t] of steps) j = pour(j, f, t);
    expect(isSorted(j)).toBe(true);
  });

  test("stars reward tidy solves", () => {
    expect(starsFor(10, 10)).toBe(3);
    expect(starsFor(15, 10)).toBe(2);
    expect(starsFor(16, 10)).toBe(1);
  });
});

describe("Sort the Snacks levels", () => {
  test.each(Array.from({ length: LEVEL_COUNT }, (_, i) => [i + 1]))(
    "level %i is a fair mix that can be sorted",
    (n) => {
      const l = getLevel(n - 1);
      const all = l.jars.flat();
      for (let c = 0; c < l.colours; c++) expect(all.filter((x) => x === c)).toHaveLength(CAPACITY);
      expect(isSorted(l.jars)).toBe(false);
      let j = l.jars;
      const steps = solve(j);
      expect(steps).not.toBeNull();
      for (const [f, t] of steps) j = pour(j, f, t);
      expect(isSorted(j)).toBe(true);
      expect(l.par).toBeGreaterThan(0);
    },
  );

  test("levels are built the same on every device", () => {
    expect(makePuzzle(4, 2, 3)).toEqual(makePuzzle(4, 2, 3));
  });
});
