import { describe, expect, test } from "bun:test";
import { shownLines } from "../../../../src/view/tree/shown-lines.ts";

describe("shownLines", () => {
  test("keeps every line where it is without folds", () => {
    expect(shownLines([1, 5, 9], [], 10)).toEqual({ lines: [1, 5, 9], count: 10 });
  });

  test("moves lines after a fold up by the lines it hides", () => {
    // Lines 3 to 6 are hidden under the entry on line 2
    expect(shownLines([1, 2, 7, 10], [{ start: 2, hiddenFrom: 3, hiddenTo: 6 }], 10)).toEqual({
      lines: [1, 2, 3, 6],
      count: 6,
    });
  });

  test("places lines inside a fold on its first line", () => {
    const fold = { start: 2, hiddenFrom: 3, hiddenTo: 6 };
    expect(shownLines([3, 4, 6], [fold], 10).lines).toEqual([2, 2, 2]);
  });

  test("keeps the first lines of an entry whose opening text goes on over several lines", () => {
    // The opening tag takes lines 2 to 4, its content and closing tag lines 5 to 8
    const fold = { start: 2, hiddenFrom: 5, hiddenTo: 8 };
    expect(shownLines([3, 4, 7, 9], [fold], 9)).toEqual({ lines: [3, 4, 2, 5], count: 5 });
  });

  test("adds up several folds", () => {
    const folds = [
      { start: 1, hiddenFrom: 2, hiddenTo: 3 },
      { start: 4, hiddenFrom: 5, hiddenTo: 9 },
      { start: 12, hiddenFrom: 13, hiddenTo: 20 },
    ];
    expect(shownLines([2, 4, 8, 10, 11, 15, 21], folds, 21)).toEqual({ lines: [1, 2, 2, 3, 4, 5, 6], count: 6 });
  });
});
