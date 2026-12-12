import { DEFAULT_SEARCH_OPTIONS, type SearchOptions } from "../../formats/core/query";
import { isBoolean, isNonEmptyString, isObject, pickValid, type Schema } from "../../shared/guards";

/** A search that was run with Enter: its text and the switches it was run with. */
export interface SavedSearch {
  /** What was searched for. */
  readonly text: string;
  /** The switches it was run with, such as case and whole words. */
  readonly options: SearchOptions;
}

/** The searches of one file, newest first, and when the file was last searched. */
interface FileHistory {
  /** Milliseconds since 1970, used to drop the files searched longest ago. */
  readonly used: number;
  /** The searches, newest first. */
  readonly searches: readonly SavedSearch[];
}

/** The searches of every file, by the file's address. */
export type Histories = Readonly<Record<string, FileHistory>>;

/** The key the searches are stored under. */
const STORAGE_KEY = "searchHistory";
/** Searches are kept for at most this many files. The files searched longest ago are dropped. */
export const MAX_FILES = 200;
/** Longer searches, such as a pasted block of text, are not kept. */
export const MAX_SEARCH_LENGTH = 500;
/** At most this many searches of other files are offered. */
const MAX_ELSEWHERE = 5;

/** What each stored switch of a search may be. */
const SEARCH_OPTIONS: Schema<SearchOptions> = { caseSensitive: isBoolean, wholeWord: isBoolean, regex: isBoolean };

/**
 * Reads the switches of a stored search.
 *
 * @param stored - What was stored.
 * @returns The switches, with the defaults for those that are missing or not valid.
 */
function readOptions(stored: unknown): SearchOptions {
  return { ...DEFAULT_SEARCH_OPTIONS, ...pickValid(stored, SEARCH_OPTIONS) };
}

/**
 * Reads a stored search.
 *
 * @param stored - What was stored.
 * @returns The search, or null if it has no text.
 */
function readSearch(stored: unknown): SavedSearch | null {
  if (!isObject(stored) || !isNonEmptyString(stored["text"])) return null;
  return { text: stored["text"], options: readOptions(stored["options"]) };
}

/**
 * Reads the stored searches, keeping only valid entries.
 *
 * @param stored - What was stored, which may be missing or come from an older version.
 * @returns The searches of every file.
 */
export function readHistories(stored: unknown): Histories {
  if (!isObject(stored)) return {};
  const histories: Record<string, FileHistory> = {};
  for (const [file, history] of Object.entries(stored)) {
    if (!isObject(history)) continue;
    const { used, searches } = history;
    if (typeof used !== "number" || !Array.isArray(searches)) continue;
    const valid = searches.flatMap((search: unknown) => readSearch(search) ?? []);
    if (valid.length > 0) histories[file] = { used, searches: valid };
  }
  return histories;
}

/**
 * Adds a search to the front of a file's history.
 *
 * @remarks
 * A search with the same text moves to the front instead of showing twice. The history keeps
 * the newest `limit` searches, and only the {@link MAX_FILES} files searched last are kept.
 *
 * @param histories - The searches of every file.
 * @param file - The file's address.
 * @param search - The search.
 * @param limit - How many searches a file keeps.
 * @param now - The time, in milliseconds since 1970.
 * @returns The new histories. The same ones if the search is empty or too long.
 */
export function addSearch(
  histories: Histories,
  file: string,
  search: SavedSearch,
  limit: number,
  now: number,
): Histories {
  if (!search.text || search.text.length > MAX_SEARCH_LENGTH) return histories;
  const earlier = (histories[file]?.searches ?? []).filter(({ text }) => text !== search.text);
  const updated = { ...histories, [file]: { used: now, searches: [search, ...earlier].slice(0, limit) } };
  const files = Object.keys(updated);
  if (files.length <= MAX_FILES) return updated;
  const kept = files.sort((a, b) => (updated[b]?.used ?? 0) - (updated[a]?.used ?? 0)).slice(0, MAX_FILES);
  return Object.fromEntries(kept.flatMap((name) => (updated[name] ? [[name, updated[name]]] : [])));
}

/**
 * Removes a search from one file's history, or from every file's.
 *
 * @param histories - The searches of every file.
 * @param text - The text of the search.
 * @param file - The file's address, or null for every file.
 * @returns The new histories. Files left without searches are dropped.
 */
export function removeSearch(histories: Histories, text: string, file: string | null): Histories {
  const result: Record<string, FileHistory> = {};
  for (const [name, history] of Object.entries(histories)) {
    const searches =
      file === null || name === file ? history.searches.filter((search) => search.text !== text) : history.searches;
    if (searches.length > 0) result[name] = { ...history, searches };
  }
  return result;
}

/**
 * Returns the newest searches of other files that the file has not run itself.
 *
 * @param histories - The searches of every file.
 * @param file - The file's address.
 * @returns At most five searches, newest file first, each text once.
 */
export function searchesElsewhere(histories: Histories, file: string): SavedSearch[] {
  const own = new Set(histories[file]?.searches.map(({ text }) => text));
  const others = Object.entries(histories)
    .filter(([name]) => name !== file)
    .sort(([, a], [, b]) => b.used - a.used);
  const result: SavedSearch[] = [];
  for (const [, history] of others) {
    for (const search of history.searches) {
      if (own.has(search.text)) continue;
      own.add(search.text);
      result.push(search);
      if (result.length >= MAX_ELSEWHERE) return result;
    }
  }
  return result;
}

/**
 * Counts the stored searches and the files they belong to.
 *
 * @param histories - The searches of every file.
 * @returns The number of searches and of files.
 */
export function countSearches(histories: Histories): { searches: number; files: number } {
  const all = Object.values(histories);
  return { searches: all.reduce((sum, history) => sum + history.searches.length, 0), files: all.length };
}

/**
 * Reads the searches of every file from storage.
 *
 * @returns The searches. None if storage cannot be read.
 */
export async function loadHistories(): Promise<Histories> {
  try {
    const items = await chrome.storage.local.get(STORAGE_KEY);
    return readHistories(items[STORAGE_KEY]);
  } catch {
    return {};
  }
}

/** Removes the searches of every file. */
export async function clearHistories(): Promise<void> {
  await chrome.storage.local.remove(STORAGE_KEY);
}

/**
 * The searches of the open file, kept in `chrome.storage.local` so they are offered again the
 * next time it opens. The searches of other files are offered too.
 *
 * @remarks
 * Only the text searched for, its switches and the file's address are stored, never the file.
 * Every change reads storage again first, so tabs with other files lose nothing.
 */
export class SearchHistory {
  readonly #file: string;
  readonly #limit: number;
  #histories: Histories = {};
  /** The last change, which the next one waits for. */
  #lastChange: Promise<void> = Promise.resolve();

  /**
   * Creates the history of a file. Call {@link SearchHistory.load} before reading it.
   *
   * @param file - The file's address.
   * @param limit - How many searches the file keeps.
   */
  constructor(file: string, limit: number) {
    this.#file = file;
    this.#limit = limit;
  }

  /**
   * The file's own searches.
   *
   * @returns The searches, newest first.
   */
  get own(): readonly SavedSearch[] {
    return this.#histories[this.#file]?.searches ?? [];
  }

  /**
   * The searches of other files that this file has not run.
   *
   * @returns At most five searches, newest first.
   */
  get elsewhere(): readonly SavedSearch[] {
    return searchesElsewhere(this.#histories, this.#file);
  }

  /** Reads the stored searches. */
  async load(): Promise<void> {
    this.#histories = await loadHistories();
  }

  /**
   * Adds a search to the front of the file's history.
   *
   * @param search - The search.
   */
  async add(search: SavedSearch): Promise<void> {
    await this.#change((histories) => addSearch(histories, this.#file, search, this.#limit, Date.now()));
  }

  /**
   * Removes a search.
   *
   * @param text - The text of the search.
   * @param everywhere - Whether to remove it from every file, not only this one.
   */
  async remove(text: string, everywhere: boolean): Promise<void> {
    await this.#change((histories) => removeSearch(histories, text, everywhere ? null : this.#file));
  }

  /** Removes the file's own searches. */
  async clearOwn(): Promise<void> {
    await this.#change((histories) => Object.fromEntries(Object.entries(histories).filter(([f]) => f !== this.#file)));
  }

  /**
   * Reads the stored searches, changes them and stores them.
   *
   * @remarks
   * Changes run one after the other, so a quick second change never reads the searches before
   * the first one is written and so never undoes it.
   *
   * @param change - Returns the changed searches.
   * @returns A promise that settles once the change is stored.
   */
  #change(change: (histories: Histories) => Histories): Promise<void> {
    const run = async (): Promise<void> => {
      this.#histories = change(await loadHistories());
      try {
        await chrome.storage.local.set({ [STORAGE_KEY]: this.#histories });
      } catch {
        // Without storage the searches are kept until the page closes.
      }
    };
    this.#lastChange = this.#lastChange.then(run, run);
    return this.#lastChange;
  }
}
