import { findMatches, type SearchMatch } from "../../formats/core/find";
import { type SearchOptions, TextQuery, wildcardPattern } from "../../formats/core/query";
import type { Syntax } from "../../formats/core/syntax";
import { getLog } from "../../log/logging";
import { m } from "../../paraglide/messages";

/** The logger of searches. It never logs what was searched for, only how long it is. */
const log = getLog("view", "search");

/** A search with `*` read as any text, offered when the search as typed found nothing. */
export interface WildcardSuggestion {
  /** The regular expression with `*` read as any text. */
  readonly pattern: string;
  /** How many lines it finds. */
  readonly count: number;
}

/**
 * What the last search of the search box found, and which match is current.
 *
 * @remarks
 * Input the language reads as a path, such as `/orders/order[2]` in XML, looks up the entries
 * it selects, unless regular expressions are switched on. Everything else is a search for text.
 * It holds no element of the page, so the search box decides what the page shows.
 *
 * @typeParam N - The type of the nodes.
 */
export class SearchResults<N extends object> {
  readonly #nodes: readonly N[];
  readonly #syntax: Syntax<N>;
  /** The text searched for, or an empty string for a path. */
  #text = "";
  /** The path looked up, or an empty string for a search. */
  #path = "";
  #query: TextQuery | null = null;
  /** Whether the text is not a valid regular expression, or the path cannot be read. */
  #isInvalid = false;
  /** The lines with a hit, or the entries the path selects. */
  #matches: SearchMatch<N>[] = [];
  #index = -1;

  /**
   * Creates the results of no search.
   *
   * @param nodes - The top-level nodes of the file.
   * @param syntax - How the file's lines are written and its paths are read.
   */
  constructor(nodes: readonly N[], syntax: Syntax<N>) {
    this.#nodes = nodes;
    this.#syntax = syntax;
  }

  /**
   * The text searched for, as typed but without surrounding spaces.
   *
   * @returns The text, or an empty string if a path was looked up or nothing was run.
   */
  get text(): string {
    return this.#text;
  }

  /**
   * The path looked up.
   *
   * @returns The path, or an empty string if text was searched for or nothing was run.
   */
  get path(): string {
    return this.#path;
  }

  /**
   * What the search for text matches.
   *
   * @returns The query, or null for a path or a search that is not valid.
   */
  get query(): TextQuery | null {
    return this.#query;
  }

  /**
   * What was found.
   *
   * @returns The lines with a hit, or the entries the path selects.
   */
  get matches(): readonly SearchMatch<N>[] {
    return this.#matches;
  }

  /**
   * Which match is current.
   *
   * @returns Its place in the list of matches, or -1 before the first is visited.
   */
  get index(): number {
    return this.#index;
  }

  /**
   * The current match.
   *
   * @returns The match, or undefined before the first is visited.
   */
  get current(): SearchMatch<N> | undefined {
    return this.#matches[this.#index];
  }

  /**
   * Whether a search or path was run.
   *
   * @returns True after a run with text, until it runs again with none.
   */
  get hasRun(): boolean {
    return this.#text !== "" || this.#path !== "";
  }

  /**
   * Tells whether some text is what the last search ran with.
   *
   * @param value - The text in the input.
   * @returns True if it is the same apart from surrounding spaces.
   */
  ranWith(value: string): boolean {
    return value.trim() === (this.#path || this.#text);
  }

  /**
   * Searches for text or looks up a path, with no match current yet.
   *
   * @param value - The text in the input.
   * @param options - How the text is matched.
   */
  run(value: string, options: SearchOptions): void {
    const started = performance.now();
    const text = value.trim();
    const path = !options.regex && this.#syntax.paths.isPath(value) ? text : "";
    this.#path = path;
    this.#text = path ? "" : text;
    this.#query = null;
    this.#isInvalid = false;
    this.#matches = [];
    this.#index = -1;
    if (path) {
      const found = this.#syntax.paths.findAll(path);
      this.#isInvalid = found === null;
      this.#matches = (found ?? []).map((node) => ({ node, isClosingLine: false }));
    } else if (this.#text) {
      try {
        this.#query = new TextQuery(this.#text, options);
        this.#matches = findMatches(this.#nodes, this.#query, this.#syntax);
      } catch {
        this.#isInvalid = true;
      }
    }
    log.trace("Searched, {matches} matches", {
      kind: path ? "path" : "text",
      length: text.length,
      ...options,
      matches: this.#matches.length,
      isInvalid: this.#isInvalid,
      ms: Math.round(performance.now() - started),
    });
  }

  /**
   * Makes a match current.
   *
   * @param index - Its place in the list of matches.
   */
  moveTo(index: number): void {
    this.#index = index;
  }

  /**
   * Returns the match after or before the current one, wrapping around at the ends.
   *
   * @param direction - 1 for the next match, -1 for the previous one.
   * @returns Its place in the list of matches, or null if there are none.
   */
  next(direction: 1 | -1): number | null {
    const count = this.#matches.length;
    return count > 0 ? (this.#index + direction + count) % count : null;
  }

  /**
   * Returns what was run, for the history of searches.
   *
   * @returns The text or path, or null if nothing valid was run.
   */
  remembered(): string | null {
    const text = this.#path || this.#text;
    return text && !this.#isInvalid ? text : null;
  }

  /**
   * Returns the search with `*` read as any text, when a search with `*` found nothing and
   * that one finds something.
   *
   * @param options - How the text is matched.
   * @returns The search and how many lines it finds, or null if there is none to offer.
   */
  wildcardSuggestion(options: SearchOptions): WildcardSuggestion | null {
    if (!this.#text || this.#matches.length > 0) return null;
    const pattern = wildcardPattern(this.#text, options);
    if (!pattern) return null;
    try {
      const count = findMatches(this.#nodes, new TextQuery(pattern, { ...options, regex: true }), this.#syntax).length;
      return count > 0 ? { pattern, count } : null;
    } catch {
      // Still not a valid regular expression, such as `(a*`
      return null;
    }
  }

  /**
   * Returns what the counter shows.
   *
   * @returns For example "3 of 14", "No matches", "Found" or "12 found" for a path, or nothing
   *   without a query.
   */
  counterText(): string {
    const count = this.#matches.length;
    if (this.#isInvalid) return this.#path ? m.invalidPath() : m.invalidPattern();
    const position = m.matchPosition({ position: this.#index + 1, count });
    if (this.#path) {
      if (count === 0) return m.notFound();
      if (count === 1) return m.found();
      return this.#index < 0 ? m.foundCount({ count }) : position;
    }
    if (!this.#query) return "";
    if (count === 0) return m.noMatches();
    return position;
  }
}
