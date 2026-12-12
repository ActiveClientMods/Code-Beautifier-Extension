import { describe, expect, test } from "bun:test";
import { DEFAULT_SEARCH_OPTIONS } from "../../../../src/formats/core/query.ts";
import {
  addSearch,
  countSearches,
  type Histories,
  MAX_FILES,
  MAX_SEARCH_LENGTH,
  readHistories,
  removeSearch,
  type SavedSearch,
  SearchHistory,
  searchesElsewhere,
} from "../../../../src/view/search/search-history.ts";

/**
 * Makes a search with the default switches.
 *
 * @param text - The text searched for.
 * @returns The search.
 */
const search = (text: string): SavedSearch => ({ text, options: DEFAULT_SEARCH_OPTIONS });

/**
 * Returns the texts of a file's searches.
 *
 * @param histories - The searches of every file.
 * @param file - The file.
 * @returns The texts, newest first.
 */
const textsOf = (histories: Histories, file: string): string[] =>
  histories[file]?.searches.map(({ text }) => text) ?? [];

describe("search history", () => {
  test("puts a new search first and moves a repeated one to the front", () => {
    let histories: Histories = {};
    for (const text of ["a", "b", "a"]) histories = addSearch(histories, "f", search(text), 20, 1);
    expect(textsOf(histories, "f")).toEqual(["a", "b"]);
  });

  test("keeps the newest searches up to the limit", () => {
    let histories: Histories = {};
    for (const text of ["a", "b", "c", "d"]) histories = addSearch(histories, "f", search(text), 3, 1);
    expect(textsOf(histories, "f")).toEqual(["d", "c", "b"]);
  });

  test("keeps no empty or very long searches", () => {
    const long = search("x".repeat(MAX_SEARCH_LENGTH + 1));
    expect(addSearch({}, "f", search(""), 20, 1)).toEqual({});
    expect(addSearch({}, "f", long, 20, 1)).toEqual({});
  });

  test("drops the files searched longest ago", () => {
    let histories: Histories = {};
    for (let i = 0; i <= MAX_FILES; i++) histories = addSearch(histories, `file ${i}`, search("a"), 20, i);
    expect(Object.keys(histories)).toHaveLength(MAX_FILES);
    expect(histories["file 0"]).toBeUndefined();
    expect(histories[`file ${MAX_FILES}`]).toBeDefined();
  });

  test("offers the newest searches of other files that the file has not run", () => {
    let histories: Histories = {};
    histories = addSearch(histories, "old", search("x"), 20, 1);
    histories = addSearch(histories, "old", search("shared"), 20, 1);
    histories = addSearch(histories, "new", search("y"), 20, 2);
    histories = addSearch(histories, "here", search("shared"), 20, 3);
    expect(searchesElsewhere(histories, "here").map(({ text }) => text)).toEqual(["y", "x"]);
  });

  test("removes a search from one file or from every file", () => {
    let histories: Histories = {};
    histories = addSearch(histories, "f", search("a"), 20, 1);
    histories = addSearch(histories, "f", search("b"), 20, 1);
    histories = addSearch(histories, "g", search("a"), 20, 1);
    expect(textsOf(removeSearch(histories, "a", "f"), "g")).toEqual(["a"]);
    expect(textsOf(removeSearch(histories, "a", "f"), "f")).toEqual(["b"]);
    expect(Object.keys(removeSearch(histories, "a", null))).toEqual(["f"]);
    expect(countSearches(histories)).toEqual({ searches: 3, files: 2 });
  });

  test("reads back what it stored and leaves out what is not valid", () => {
    const histories = addSearch({}, "f", { text: "a", options: { ...DEFAULT_SEARCH_OPTIONS, regex: true } }, 20, 1);
    expect(readHistories(structuredClone(histories))).toEqual(histories);
    expect(
      readHistories({ f: { used: 1, searches: [{ text: "a" }, { text: 3 }, null] }, g: { used: "1", searches: [] } }),
    ).toEqual({ f: { used: 1, searches: [search("a")] } });
    expect(readHistories("history")).toEqual({});
  });

  test("keeps every search of quick searches in a row", async () => {
    let stored: Record<string, unknown> = {};
    // Each call answers in a later microtask, so quick calls overlap as they do in the browser
    const later = <T>(value: () => T): Promise<T> => Promise.resolve().then(value);
    const local = {
      get: () => later(() => ({ ...stored })),
      set: (items: Record<string, unknown>) =>
        later(() => {
          stored = { ...stored, ...items };
        }),
    };
    Object.assign(globalThis, { chrome: { storage: { local } } });
    try {
      const history = new SearchHistory("f", 20);
      await Promise.all([history.add(search("a")), history.add(search("b"))]);
      expect(textsOf(readHistories(stored["searchHistory"]), "f")).toEqual(["b", "a"]);
    } finally {
      Reflect.deleteProperty(globalThis, "chrome");
    }
  });
});
