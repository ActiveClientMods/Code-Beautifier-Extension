import { describe, expect, test } from "bun:test";
import type { OutlineNode } from "../../../../src/formats/core/outline-node.ts";
import { DEFAULT_SEARCH_OPTIONS } from "../../../../src/formats/core/query.ts";
import { JsonFile } from "../../../../src/formats/json/json-file.ts";
import { SearchResults } from "../../../../src/view/search/search-results.ts";

/** Two orders, one of them open. */
const FILE = new JsonFile(
  '{"orders": [{"id": "A-1", "status": "open"}, {"id": "A-2", "status": "closed"}], "note": "open all day"}',
  "orders.json",
);

/**
 * Creates the results of no search in the file.
 *
 * @returns The results.
 */
function results(): SearchResults<OutlineNode> {
  return new SearchResults(FILE.nodes, FILE.syntax);
}

describe("the results of the search box", () => {
  test("find each line with the text and go round them", () => {
    const found = results();
    found.run("  open ", DEFAULT_SEARCH_OPTIONS);
    expect(found.text).toBe("open");
    expect(found.path).toBe("");
    expect(found.matches).toHaveLength(2);
    expect(found.index).toBe(-1);
    expect(found.next(1)).toBe(0);
    found.moveTo(1);
    expect(found.next(1)).toBe(0);
    expect(found.next(-1)).toBe(0);
    expect(found.current).toBe(found.matches[1]);
    expect(found.counterText()).toBe("2 of 2");
  });

  test("look up a path instead of searching for it", () => {
    const found = results();
    found.run("$.orders[1].id", DEFAULT_SEARCH_OPTIONS);
    expect(found.path).toBe("$.orders[1].id");
    expect(found.text).toBe("");
    expect(found.query).toBeNull();
    expect(found.matches.map(({ node }) => node.value)).toEqual(['"A-2"']);
    expect(found.counterText()).toBe("Found");
  });

  test("search for a path's text when regular expressions are on", () => {
    const found = results();
    found.run("$.orders", { ...DEFAULT_SEARCH_OPTIONS, regex: true });
    expect(found.path).toBe("");
    expect(found.text).toBe("$.orders");
  });

  test("remember only what ran and is valid", () => {
    const found = results();
    expect(found.remembered()).toBeNull();
    found.run("(open", { ...DEFAULT_SEARCH_OPTIONS, regex: true });
    expect(found.remembered()).toBeNull();
    expect(found.counterText()).not.toBe("");
    found.run("open", DEFAULT_SEARCH_OPTIONS);
    expect(found.remembered()).toBe("open");
  });

  test("tell whether the input is what ran, until it runs with no text", () => {
    const found = results();
    found.run("open", DEFAULT_SEARCH_OPTIONS);
    expect(found.hasRun).toBe(true);
    expect(found.ranWith(" open")).toBe(true);
    expect(found.ranWith("opens")).toBe(false);
    found.run("", DEFAULT_SEARCH_OPTIONS);
    expect(found.hasRun).toBe(false);
    expect(found.matches).toHaveLength(0);
    expect(found.next(1)).toBeNull();
    expect(found.counterText()).toBe("");
  });

  test("offer the search with * as any text only when the search as typed found nothing", () => {
    const found = results();
    found.run("A-*", DEFAULT_SEARCH_OPTIONS);
    expect(found.matches).toHaveLength(0);
    expect(found.counterText()).toBe("No matches");
    expect(found.wildcardSuggestion(DEFAULT_SEARCH_OPTIONS)?.count).toBe(2);
    found.run("open", DEFAULT_SEARCH_OPTIONS);
    expect(found.wildcardSuggestion(DEFAULT_SEARCH_OPTIONS)).toBeNull();
  });
});
