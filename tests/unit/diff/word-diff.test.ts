import { describe, expect, test } from "bun:test";
import { diffWords, WORD_DIFF_LIMIT, type Span } from "../../../src/diff/word-diff.ts";

/**
 * Returns the texts of the parts of a line.
 *
 * @param line - The line.
 * @param spans - The parts.
 * @returns The text of each part.
 */
const textsOf = (line: string, spans: readonly Span[]): string[] => spans.map(([start, end]) => line.slice(start, end));

describe("comparing the words of two lines", () => {
  test("finds nothing in equal lines", () => {
    expect(diffWords("<a>text</a>", "<a>text</a>")).toEqual({ removed: [], added: [] });
    expect(diffWords("", "")).toEqual({ removed: [], added: [] });
  });

  test("marks one changed word", () => {
    const before = '<Amount currency="EUR">100.00</Amount>';
    const after = '<Amount currency="USD">100.00</Amount>';
    const changes = diffWords(before, after);
    expect(textsOf(before, changes.removed)).toEqual(["EUR"]);
    expect(textsOf(after, changes.added)).toEqual(["USD"]);
  });

  test("marks digits and letters as words, and punctuation one character at a time", () => {
    const changes = diffWords("total: 100.00", "total; 100.50");
    expect(textsOf("total: 100.00", changes.removed)).toEqual([":", "00"]);
    expect(textsOf("total; 100.50", changes.added)).toEqual([";", "50"]);
  });

  test("treats letters with accents and other scripts as parts of words", () => {
    const changes = diffWords("Straße Müller", "Straße Möller");
    expect(textsOf("Straße Müller", changes.removed)).toEqual(["Müller"]);
    expect(textsOf("Straße Möller", changes.added)).toEqual(["Möller"]);
  });

  test("marks a change of white space only", () => {
    const changes = diffWords("a  b", "a b");
    expect(changes).toEqual({ removed: [[1, 3]], added: [[1, 2]] });
  });

  test("marks only the added side when words were added", () => {
    const changes = diffWords("one three", "one two three");
    expect(changes.removed).toEqual([]);
    expect(textsOf("one two three", changes.added)).toEqual(["two "]);
  });

  test("joins changed words that only have spaces between them", () => {
    const changes = diffWords("keep a b c keep", "keep x y z keep");
    expect(textsOf("keep a b c keep", changes.removed)).toEqual(["a b c"]);
    expect(textsOf("keep x y z keep", changes.added)).toEqual(["x y z"]);
  });

  test("keeps changed words apart when something unchanged lies between them", () => {
    const changes = diffWords("a=1, b=2", "a=3, b=4");
    expect(textsOf("a=1, b=2", changes.removed)).toEqual(["1", "2"]);
  });

  test("marks the whole of a line that became empty or was empty", () => {
    expect(diffWords("gone", "")).toEqual({ removed: [[0, 4]], added: [] });
    expect(diffWords("", "new")).toEqual({ removed: [], added: [[0, 3]] });
  });

  test("marks lines over the limit as changed as a whole, but still splits lines at the limit", () => {
    const long = "x".repeat(WORD_DIFF_LIMIT + 1);
    expect(diffWords(long, `${long}y`)).toEqual({
      removed: [[0, long.length]],
      added: [[0, long.length + 1]],
    });
    const atLimit = "y ".repeat(WORD_DIFF_LIMIT / 2);
    expect(diffWords(atLimit, `${atLimit.slice(0, -1)}.`)).toEqual({
      removed: [[WORD_DIFF_LIMIT - 1, WORD_DIFF_LIMIT]],
      added: [[WORD_DIFF_LIMIT - 1, WORD_DIFF_LIMIT]],
    });
  });

  test("marks lines that are too different to compare quickly as changed as a whole", () => {
    const before = Array.from({ length: 600 }, (_, index) => `a${String(index)}`).join(" ");
    const after = Array.from({ length: 600 }, (_, index) => `b${String(index)}`).join(" ");
    expect(diffWords(before, after)).toEqual({ removed: [[0, before.length]], added: [[0, after.length]] });
  });

  test("covers every character of a surrogate pair", () => {
    const changes = diffWords("a 😀 b", "a 😎 b");
    expect(textsOf("a 😀 b", changes.removed)).toEqual(["😀"]);
    expect(textsOf("a 😎 b", changes.added)).toEqual(["😎"]);
  });
});
