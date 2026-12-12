import { describe, expect, test } from "bun:test";
import { diffSequences, type Diff } from "../../../src/diff/sequence-diff.ts";

/**
 * Builds the second sequence from the first and the runs, and checks that the runs line up.
 *
 * @param a - The first sequence.
 * @param b - The second sequence, where added items come from.
 * @param diff - The comparison of both.
 * @returns The rebuilt second sequence.
 */
function apply(a: readonly string[], b: readonly string[], diff: Diff): string[] {
  const result: string[] = [];
  let atA = 0;
  let atB = 0;
  for (const run of diff.runs) {
    expect(run.count).toBeGreaterThan(0);
    expect(run.aStart).toBe(atA);
    expect(run.bStart).toBe(atB);
    if (run.kind === "same") {
      expect(b.slice(atB, atB + run.count)).toEqual(a.slice(atA, atA + run.count));
      result.push(...a.slice(atA, atA + run.count));
    }
    if (run.kind === "added") result.push(...b.slice(atB, atB + run.count));
    if (run.kind !== "added") atA += run.count;
    if (run.kind !== "removed") atB += run.count;
  }
  expect(atA).toBe(a.length);
  return result;
}

/**
 * Counts the removed and added items of a comparison.
 *
 * @param diff - The comparison.
 * @returns How many items were removed or added.
 */
const cost = (diff: Diff): number =>
  diff.runs.filter(({ kind }) => kind !== "same").reduce((sum, { count }) => sum + count, 0);

/**
 * Finds the fewest removed and added items between two sequences the slow way, through their longest common subsequence.
 *
 * @param a - The first sequence.
 * @param b - The second sequence.
 * @returns How many items must be removed or added at least.
 */
function leastCost(a: readonly string[], b: readonly string[]): number {
  let previous = new Array<number>(b.length + 1).fill(0);
  for (const item of a) {
    const row = [0];
    b.forEach((other, j) => {
      row.push(item === other ? (previous[j] ?? 0) + 1 : Math.max(previous[j + 1] ?? 0, row[j] ?? 0));
    });
    previous = row;
  }
  return a.length + b.length - 2 * (previous[b.length] ?? 0);
}

/**
 * Returns pseudo-random numbers from a fixed seed, so a failure can be repeated.
 *
 * @param seed - The seed.
 * @returns A function that returns the next number, from 0 up to 1.
 */
function randomFrom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1_103_515_245 + 12_345) % 2 ** 31;
    return state / 2 ** 31;
  };
}

describe("comparing sequences", () => {
  test("finds nothing between two empty sequences", () => {
    expect(diffSequences([], [])).toEqual({ runs: [], truncated: false });
  });

  test("keeps identical sequences as one run", () => {
    expect(diffSequences(["a", "b", "c"], ["a", "b", "c"])).toEqual({
      runs: [{ kind: "same", aStart: 0, bStart: 0, count: 3 }],
      truncated: false,
    });
  });

  test("adds everything to an empty sequence and removes everything from one that becomes empty", () => {
    expect(diffSequences([], ["a", "b"]).runs).toEqual([{ kind: "added", aStart: 0, bStart: 0, count: 2 }]);
    expect(diffSequences(["a", "b"], []).runs).toEqual([{ kind: "removed", aStart: 0, bStart: 0, count: 2 }]);
  });

  test("finds items added at the start, in the middle and at the end", () => {
    expect(diffSequences(["b", "c"], ["a", "b", "c"]).runs).toEqual([
      { kind: "added", aStart: 0, bStart: 0, count: 1 },
      { kind: "same", aStart: 0, bStart: 1, count: 2 },
    ]);
    expect(diffSequences(["a", "c"], ["a", "b", "c"]).runs).toEqual([
      { kind: "same", aStart: 0, bStart: 0, count: 1 },
      { kind: "added", aStart: 1, bStart: 1, count: 1 },
      { kind: "same", aStart: 1, bStart: 2, count: 1 },
    ]);
    expect(diffSequences(["a", "b"], ["a", "b", "c"]).runs).toEqual([
      { kind: "same", aStart: 0, bStart: 0, count: 2 },
      { kind: "added", aStart: 2, bStart: 2, count: 1 },
    ]);
  });

  test("finds items removed at the start, in the middle and at the end", () => {
    expect(diffSequences(["a", "b", "c"], ["b", "c"]).runs).toEqual([
      { kind: "removed", aStart: 0, bStart: 0, count: 1 },
      { kind: "same", aStart: 1, bStart: 0, count: 2 },
    ]);
    expect(diffSequences(["a", "b", "c"], ["a", "c"]).runs).toEqual([
      { kind: "same", aStart: 0, bStart: 0, count: 1 },
      { kind: "removed", aStart: 1, bStart: 1, count: 1 },
      { kind: "same", aStart: 2, bStart: 1, count: 1 },
    ]);
    expect(diffSequences(["a", "b", "c"], ["a", "b"]).runs).toEqual([
      { kind: "same", aStart: 0, bStart: 0, count: 2 },
      { kind: "removed", aStart: 2, bStart: 2, count: 1 },
    ]);
  });

  test("puts what was removed before what was added when items are replaced", () => {
    expect(diffSequences(["a", "x", "y", "d"], ["a", "1", "2", "3", "d"]).runs).toEqual([
      { kind: "same", aStart: 0, bStart: 0, count: 1 },
      { kind: "removed", aStart: 1, bStart: 1, count: 2 },
      { kind: "added", aStart: 3, bStart: 1, count: 3 },
      { kind: "same", aStart: 3, bStart: 4, count: 1 },
    ]);
  });

  test("removes just one of several equal items", () => {
    const diff = diffSequences(["x", "x", "x"], ["x", "x"]);
    expect(cost(diff)).toBe(1);
    expect(apply(["x", "x", "x"], ["x", "x"], diff)).toEqual(["x", "x"]);
  });

  test("keeps the equal items between changes when lines repeat", () => {
    const a = ["<a>", "</a>", "<a>", "</a>", "<b>"];
    const b = ["<a>", "</a>", "<c>", "<a>", "</a>"];
    const diff = diffSequences(a, b);
    expect(cost(diff)).toBe(2);
    expect(apply(a, b, diff)).toEqual(b);
  });

  test("finds the empty last line of a text that ends with a line break", () => {
    expect(diffSequences("x\ny\n".split("\n"), "x\ny".split("\n")).runs).toEqual([
      { kind: "same", aStart: 0, bStart: 0, count: 2 },
      { kind: "removed", aStart: 2, bStart: 2, count: 1 },
    ]);
  });

  test("sets aside a long common start and end, so even a small cost limit is enough", () => {
    const shared = Array.from({ length: 10_000 }, (_, index) => `line ${String(index)}`);
    const a = [...shared, "old", ...shared];
    const b = [...shared, "new", ...shared];
    expect(diffSequences(a, b, 2)).toEqual({
      runs: [
        { kind: "same", aStart: 0, bStart: 0, count: 10_000 },
        { kind: "removed", aStart: 10_000, bStart: 10_000, count: 1 },
        { kind: "added", aStart: 10_001, bStart: 10_000, count: 1 },
        { kind: "same", aStart: 10_001, bStart: 10_001, count: 10_000 },
      ],
      truncated: false,
    });
  });

  test("counts the middle as replaced when the cost limit is reached", () => {
    const a = ["start", "a", "b", "c", "end"];
    const b = ["start", "x", "y", "z", "end"];
    expect(diffSequences(a, b, 3)).toEqual({
      runs: [
        { kind: "same", aStart: 0, bStart: 0, count: 1 },
        { kind: "removed", aStart: 1, bStart: 1, count: 3 },
        { kind: "added", aStart: 4, bStart: 1, count: 3 },
        { kind: "same", aStart: 4, bStart: 4, count: 1 },
      ],
      truncated: true,
    });
    expect(diffSequences(a, b, 6).truncated).toBe(false);
  });

  test("stops at once with a cost limit of zero or below", () => {
    expect(diffSequences(["a"], ["b"], 0).truncated).toBe(true);
    expect(diffSequences(["a"], ["b"], -5).truncated).toBe(true);
    expect(diffSequences(["a"], ["a"], 0)).toEqual({
      runs: [{ kind: "same", aStart: 0, bStart: 0, count: 1 }],
      truncated: false,
    });
  });

  test("never needs more than every item removed and added", () => {
    const a = Array.from({ length: 50 }, (_, index) => `a${String(index)}`);
    const b = Array.from({ length: 70 }, (_, index) => `b${String(index)}`);
    const diff = diffSequences(a, b, 120);
    expect(diff.truncated).toBe(false);
    expect(cost(diff)).toBe(120);
  });

  test("rebuilds the second sequence with the fewest changes, over many random sequences", () => {
    const random = randomFrom(11);
    const items = ["a", "b", "c", "d"];
    const pick = (length: number): string[] =>
      Array.from({ length }, () => items[Math.floor(random() * items.length)] ?? "a");
    for (let round = 0; round < 500; round++) {
      const a = pick(Math.floor(random() * 14));
      const b = pick(Math.floor(random() * 14));
      const diff = diffSequences(a, b);
      expect(diff.truncated).toBe(false);
      expect(apply(a, b, diff)).toEqual(b);
      expect(cost(diff)).toBe(leastCost(a, b));
      diff.runs.forEach((run, index) => {
        const next = diff.runs[index + 1];
        if (next !== undefined) expect(next.kind === run.kind).toBe(false);
        if (run.kind === "added") expect(diff.runs[index - 1]?.kind).not.toBe("added");
        if (next?.kind === "removed") expect(run.kind).not.toBe("added");
      });
    }
  });
});
