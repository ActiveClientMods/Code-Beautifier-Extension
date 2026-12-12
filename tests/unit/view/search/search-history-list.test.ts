import { afterEach, describe, expect, test } from "bun:test";
import { DEFAULT_SEARCH_OPTIONS } from "../../../../src/formats/core/query.ts";
import { addSearch, SearchHistory } from "../../../../src/view/search/search-history.ts";
import { SearchHistoryList } from "../../../../src/view/search/search-history-list.ts";

/**
 * Stores one search of the file `f` in a storage whose read answers only when the test says so.
 *
 * @returns A function that lets the read answer.
 */
function storageAnsweringLater(): () => void {
  const searchHistory = addSearch({}, "f", { text: "Seller", options: DEFAULT_SEARCH_OPTIONS }, 20, 1);
  const { promise, resolve } = Promise.withResolvers<Record<string, unknown>>();
  Object.assign(globalThis, { chrome: { storage: { local: { get: () => promise } } } });
  return () => {
    resolve({ searchHistory });
  };
}

/**
 * Makes the list of the search box of the file `f`, with its input in the page.
 *
 * @returns The list and its input.
 */
function createList(): { list: SearchHistoryList; input: HTMLInputElement } {
  const input = document.createElement("input");
  const list = new SearchHistoryList(new SearchHistory("f", 20), input, () => undefined);
  document.body.append(input, list.element);
  return { list, input };
}

afterEach(() => {
  Reflect.deleteProperty(globalThis, "chrome");
  document.body.replaceChildren();
});

describe("search history list", () => {
  test("is busy until the searches are read, and opens then for the empty input that has the focus", async () => {
    const answer = storageAnsweringLater();
    const { list, input } = createList();
    input.focus();
    const loading = list.load();
    expect(list.element.getAttribute("aria-busy")).toBe("true");
    expect(list.isOpen).toBe(false);
    answer();
    await loading;
    expect(list.element.getAttribute("aria-busy")).toBe("false");
    expect(list.isOpen).toBe(true);
    expect(list.element.textContent).toContain("Seller");
  });

  test("stays closed when the input has text or no focus once the searches are read", async () => {
    const leave = (input: HTMLInputElement): void => {
      input.blur();
    };
    const type = (input: HTMLInputElement): void => {
      input.value = "x";
    };
    for (const prepare of [leave, type]) {
      const answer = storageAnsweringLater();
      const { list, input } = createList();
      input.focus();
      prepare(input);
      const loading = list.load();
      answer();
      await loading;
      expect(list.isOpen).toBe(false);
      document.body.replaceChildren();
    }
  });
});
