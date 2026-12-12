import { describe, expect, test } from "bun:test";
import {
  DEFAULT_SEARCH_OPTIONS,
  type SearchOptions,
  TextQuery,
  wildcardPattern,
} from "../../../../src/formats/core/query.ts";

/**
 * Finds the hits of a query and returns their text.
 *
 * @param text - The text to find.
 * @param haystack - The text to search.
 * @param options - The options that differ from the defaults.
 * @returns The text of each hit.
 */
function hits(text: string, haystack: string, options: Partial<SearchOptions> = {}): string[] {
  return new TextQuery(text, { ...DEFAULT_SEARCH_OPTIONS, ...options })
    .hits(haystack)
    .map(([start, end]) => haystack.slice(start, end));
}

describe("TextQuery", () => {
  test("ignores case and finds the text literally by default", () => {
    expect(hits("a.b", "A.B axb a.b")).toEqual(["A.B", "a.b"]);
    expect(hits("(x)", "f(x) [x]")).toEqual(["(x)"]);
    expect(hits("ÄRGER", "ärger")).toEqual(["ärger"]);
  });

  test("matches case when asked", () => {
    expect(hits("Id", "id Id ID", { caseSensitive: true })).toEqual(["Id"]);
  });

  test("matches whole words only when asked, also next to letters outside ASCII", () => {
    expect(hits("id", 'id="1" valid ids', { wholeWord: true })).toEqual(["id"]);
    expect(hits("straße", "Straße, Straßen", { wholeWord: true })).toEqual(["Straße"]);
    expect(hits("ab", "über ab", { wholeWord: true })).toEqual(["ab"]);
  });

  test("reads regular expressions when asked", () => {
    expect(hits("\\d+", "line 12 of 340", { regex: true })).toEqual(["12", "340"]);
    expect(hits("^<p", "<p> <p>", { regex: true })).toEqual(["<p"]);
    expect(hits("cat|dog", "dog cat", { regex: true, wholeWord: true })).toEqual(["dog", "cat"]);
  });

  test("never returns hits of length 0", () => {
    expect(hits("x*", "axxb", { regex: true })).toEqual(["xx"]);
    expect(new TextQuery("^", { ...DEFAULT_SEARCH_OPTIONS, regex: true }).test("abc")).toBe(false);
  });

  test("throws on a regular expression that is not valid", () => {
    expect(() => new TextQuery("(a", { ...DEFAULT_SEARCH_OPTIONS, regex: true })).toThrow(SyntaxError);
  });

  test("keeps positions in text whose lower case is longer", () => {
    const text = "İstanbul x";
    expect(new TextQuery("x", DEFAULT_SEARCH_OPTIONS).hits(text)).toEqual([[9, 10]]);
  });

  test("stops at the limit", () => {
    expect(new TextQuery("a", DEFAULT_SEARCH_OPTIONS).hits("aaaa", 2)).toHaveLength(2);
  });
});

describe("wildcardPattern", () => {
  const plain = DEFAULT_SEARCH_OPTIONS;
  const regex = { ...DEFAULT_SEARCH_OPTIONS, regex: true };

  test("reads a star in a plain search as any text", () => {
    expect(wildcardPattern("Stundennachweis*2026", plain)).toBe("Stundennachweis.*2026");
    expect(wildcardPattern("*.pdf", plain)).toBe(String.raw`.*\.pdf`);
    expect(wildcardPattern("a**b", plain)).toBe("a.*b");
  });

  test("reads a star after a letter in a regular expression as any text", () => {
    expect(wildcardPattern("Stundennachweis*2026", regex)).toBe("Stundennachweis.*2026");
    expect(wildcardPattern("*foo", regex)).toBe(".*foo");
  });

  test("leaves stars that already mean something in a regular expression", () => {
    expect(wildcardPattern("a.*b", regex)).toBeNull();
    expect(wildcardPattern(String.raw`a\*b`, regex)).toBeNull();
    expect(wildcardPattern("(ab)*", regex)).toBeNull();
    expect(wildcardPattern("[ab]*c", regex)).toBeNull();
  });

  test("suggests nothing without a star", () => {
    expect(wildcardPattern("Invoice", plain)).toBeNull();
    expect(wildcardPattern("Invoice", regex)).toBeNull();
  });

  test("the suggestion finds what the star was meant to stand for", () => {
    const pattern = wildcardPattern("Stundennachweis*2026", plain) ?? "";
    expect(hits(pattern, "Stundennachweis-2026-11", { regex: true })).toEqual(["Stundennachweis-2026"]);
  });
});
