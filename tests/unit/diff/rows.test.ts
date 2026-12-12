import { describe, expect, test } from "bun:test";
import { countChanges, layOutRows, type Row } from "../../../src/diff/rows.ts";
import { diffSequences } from "../../../src/diff/sequence-diff.ts";

/**
 * Numbers lines from 0, as `l0`, `l1` and so on.
 *
 * @param count - How many lines.
 * @returns The lines.
 */
const lines = (count: number): string[] => Array.from({ length: count }, (_, index) => `l${String(index)}`);

/**
 * Writes rows short, to compare them at a glance: `=3:3` for a same line, `-2:1` and `+2:1` for
 * removed and added lines with the line they are compared with, `2|1` for a pair side by side,
 * `_` for a missing line, and `…4@5:5` for four hidden lines.
 *
 * @param rows - The rows.
 * @returns The short forms.
 */
function short(rows: readonly Row[]): string[] {
  const line = (index: number | null): string => (index === null ? "_" : String(index));
  return rows.map((row) => {
    if (row.kind === "same") return `=${line(row.left)}:${line(row.right)}`;
    if (row.kind === "pair") return `${line(row.left)}|${line(row.right)}`;
    if (row.kind === "removed") return `-${line(row.left)}:${line(row.right)}`;
    if (row.kind === "added") return `+${line(row.left)}:${line(row.right)}`;
    return `…${String(row.count)}@${String(row.left)}:${String(row.right)}`;
  });
}

describe("laying out a comparison in rows", () => {
  test("hides all of two identical files", () => {
    const { runs } = diffSequences(lines(20), lines(20));
    expect(layOutRows(runs, "split")).toEqual({
      rows: [{ kind: "skipped", left: 0, right: 0, count: 20, key: 0 }],
      changes: [],
    });
  });

  test("shows a single unchanged line instead of hiding it", () => {
    const { runs } = diffSequences(["a"], ["a"]);
    expect(short(layOutRows(runs, "split").rows)).toEqual(["=0:0"]);
  });

  test("shows three lines before and after a change and hides the rest", () => {
    const a = lines(20);
    const b = [...a.slice(0, 10), "new", ...a.slice(11)];
    const { rows, changes } = layOutRows(diffSequences(a, b).runs, "split");
    expect(short(rows)).toEqual(["…7@0:0", "=7:7", "=8:8", "=9:9", "10|10", "=11:11", "=12:12", "=13:13", "…6@14:14"]);
    expect(changes).toEqual([4]);
  });

  test("keeps the unchanged lines between two changes when they touch", () => {
    const a = lines(12);
    const b = a.map((line, index) => (index === 2 || index === 9 ? `${line}!` : line));
    const { rows, changes } = layOutRows(diffSequences(a, b).runs, "split");
    expect(short(rows)).toEqual([
      "=0:0",
      "=1:1",
      "2|2",
      ...[3, 4, 5, 6, 7, 8].map((index) => `=${String(index)}:${String(index)}`),
      "9|9",
      "=10:10",
      "=11:11",
    ]);
    expect(changes).toEqual([2, 9]);
  });

  test("keeps seven unchanged lines between changes, since hiding one line saves no room", () => {
    const a = lines(9);
    const b = a.map((line, index) => (index === 0 || index === 8 ? `${line}!` : line));
    expect(layOutRows(diffSequences(a, b).runs, "split").rows.some(({ kind }) => kind === "skipped")).toBe(false);
  });

  test("hides the middle of unchanged lines between changes from two lines on", () => {
    const a = lines(10);
    const b = a.map((line, index) => (index === 0 || index === 9 ? `${line}!` : line));
    const { rows } = layOutRows(diffSequences(a, b).runs, "split");
    expect(short(rows)).toEqual(["0|0", "=1:1", "=2:2", "=3:3", "…2@4:4", "=6:6", "=7:7", "=8:8", "9|9"]);
  });

  test("shows an unchanged run in full once it is expanded", () => {
    const a = lines(20);
    const b = [...a.slice(0, 10), "new", ...a.slice(11)];
    const { runs } = diffSequences(a, b);
    const { rows } = layOutRows(runs, "split", new Set([0]));
    expect(rows.filter(({ kind }) => kind === "skipped")).toEqual([
      { kind: "skipped", left: 14, right: 14, count: 6, key: 11 },
    ]);
    expect(short(rows).slice(0, 11)).toEqual([
      ...Array.from({ length: 10 }, (_, index) => `=${String(index)}:${String(index)}`),
      "10|10",
    ]);
  });

  test("pairs removed and added lines side by side, leaving gaps when the counts differ", () => {
    const { runs } = diffSequences(["a", "x", "y", "z", "b"], ["a", "1", "b"]);
    expect(short(layOutRows(runs, "split").rows)).toEqual(["=0:0", "1|1", "2|_", "3|_", "=4:2"]);
    const more = diffSequences(["a", "x", "b"], ["a", "1", "2", "3", "b"]).runs;
    expect(short(layOutRows(more, "split").rows)).toEqual(["=0:0", "1|1", "_|2", "_|3", "=2:4"]);
  });

  test("lists removed lines before added ones inline, each with the line it is compared with", () => {
    const { runs } = diffSequences(["a", "x", "y", "b"], ["a", "1", "b"]);
    expect(short(layOutRows(runs, "inline").rows)).toEqual(["=0:0", "-1:1", "-2:_", "+1:1", "=3:2"]);
  });

  test("lays out changes of only removed or only added lines", () => {
    expect(short(layOutRows(diffSequences(["a", "b"], ["a"]).runs, "inline").rows)).toEqual(["=0:0", "-1:_"]);
    expect(short(layOutRows(diffSequences(["a"], ["a", "b"]).runs, "inline").rows)).toEqual(["=0:0", "+_:1"]);
    expect(short(layOutRows(diffSequences([], ["a", "b"]).runs, "split").rows)).toEqual(["_|0", "_|1"]);
  });

  test("marks where each change starts in either layout", () => {
    const a = ["a", "x", "b", "c", "d", "e", "f", "g", "h", "y"];
    const b = ["a", "1", "2", "b", "c", "d", "e", "f", "g", "h"];
    const { runs } = diffSequences(a, b);
    expect(layOutRows(runs, "split").changes).toEqual([1, 10]);
    expect(layOutRows(runs, "inline").changes).toEqual([1, 11]);
  });

  test("lays out nothing for two empty files", () => {
    expect(layOutRows([], "split")).toEqual({ rows: [], changes: [] });
  });

  test("counts removed and added lines", () => {
    const { runs } = diffSequences(["a", "x", "y", "b", "c"], ["a", "1", "b", "c", "d", "e"]);
    expect(countChanges(runs)).toEqual({ removed: 2, added: 3 });
    expect(countChanges([])).toEqual({ removed: 0, added: 0 });
  });
});
