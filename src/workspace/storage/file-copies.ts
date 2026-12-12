import { getLog } from "../../log/logging";
import { isFiniteNumber, isObject, isString } from "../../shared/guards";
import { inStore, STORE } from "./database";
import type { ReadFailure, ReadResult } from "./file-access";

/** The logger of what the workspace stores. */
const log = getLog("workspace", "storage");

/** A stored copy of the text of a tab's file, and when it was stored. */
export interface StoredCopy {
  /** The text of the file when it was stored. */
  readonly text: string;
  /** When it was stored, in milliseconds since 1970. */
  readonly savedAt: number;
}

/** Where the copies are kept, by the id of their tab: the extension's IndexedDB, or a fake in tests. */
export interface CopyStore {
  get(id: string): Promise<unknown>;
  put(id: string, copy: StoredCopy): Promise<void>;
  remove(ids: readonly string[]): Promise<void>;
  ids(): Promise<string[]>;
  all(): Promise<unknown[]>;
  clear(): Promise<void>;
}

/** The copies in the extension's IndexedDB, which only its own pages can read. */
export const indexedCopyStore: CopyStore = {
  get: (id) => inStore(STORE.copies, "readonly", (store) => store.get(id)),
  put: async (id, copy) => {
    await inStore(STORE.copies, "readwrite", (store) => store.put(copy, id));
  },
  remove: async (ids) => {
    if (ids.length === 0) return;
    await inStore(STORE.copies, "readwrite", (store) => {
      for (const id of ids.slice(1)) store.delete(id);
      return store.delete(ids[0] ?? "");
    });
  },
  ids: async () => {
    const keys = await inStore(STORE.copies, "readonly", (store) => store.getAllKeys());
    return keys.filter(isString);
  },
  all: () => inStore(STORE.copies, "readonly", (store) => store.getAll()),
  clear: async () => {
    await inStore(STORE.copies, "readwrite", (store) => store.clear());
  },
};

/**
 * What a tab shows after its file was read, compared with the file's stored copy.
 *
 * - `file`: the file as it is now. There is no copy, or it has the same text.
 * - `changed`: the stored copy, because the file has other text now, such as another file in its place.
 * - `gone`: the stored copy, because the file can't be read, such as after it was moved or deleted.
 * - `locked`: the stored copy, because the browser asks again before the file may be read.
 * - `unreadable` or `needs-permission`: why the file can't be read, as there is no copy to show.
 */
export type CopyStatus = "file" | "changed" | "gone" | "locked" | ReadFailure;

/** What stored copies can answer when one is kept: kept, not kept for lack of room, not kept for another reason, or off. */
export type KeepResult = "kept" | "no-room" | "failed" | "off";

/**
 * Tells what a tab shows, from its file as it was read and its stored copy.
 *
 * @param copy - The text of the stored copy, or undefined if there is none.
 * @param read - The text of the file, or why it could not be read.
 * @returns What the tab shows.
 */
export function compareWithCopy(copy: string | undefined, read: ReadResult): CopyStatus {
  if (read.ok) return copy === undefined || copy === read.text ? "file" : "changed";
  if (copy === undefined) return read.reason;
  return read.reason === "needs-permission" ? "locked" : "gone";
}

/**
 * Reads a stored copy, keeping only one that is valid.
 *
 * @param stored - What was stored.
 * @returns The copy, or undefined if it is missing or not valid.
 */
export function readStoredCopy(stored: unknown): StoredCopy | undefined {
  if (!isObject(stored)) return undefined;
  const { text, savedAt } = stored;
  return isString(text) && isFiniteNumber(savedAt) ? { text, savedAt } : undefined;
}

/**
 * Tells whether an error says the browser has no room left to store something.
 *
 * @param error - The error.
 * @returns Whether it does.
 */
function isQuotaError(error: unknown): boolean {
  return error instanceof Object && "name" in error && error.name === "QuotaExceededError";
}

/**
 * Counts the stored copies and their size.
 *
 * @param store - Where the copies are kept.
 * @returns The number of copies and their size in bytes as UTF-8, or none if the store can't be read.
 */
export async function copyUsage(store: CopyStore = indexedCopyStore): Promise<{ files: number; bytes: number }> {
  try {
    const copies = (await store.all()).flatMap((each) => readStoredCopy(each) ?? []);
    const encoder = new TextEncoder();
    return { files: copies.length, bytes: copies.reduce((sum, { text }) => sum + encoder.encode(text).length, 0) };
  } catch (error) {
    log.warning("Could not count the stored copies {error}", { error });
    return { files: 0, bytes: 0 };
  }
}

/**
 * Deletes every stored copy.
 *
 * @param store - Where the copies are kept.
 * @returns A promise that settles once they are deleted. Errors are ignored.
 */
export async function clearCopies(store: CopyStore = indexedCopyStore): Promise<void> {
  try {
    await store.clear();
    log.info("Deleted every stored copy");
  } catch (error) {
    // A store that can't be opened holds no copies
    log.debug("Could not open the stored copies to delete them {error}", { error });
  }
}

/**
 * The stored copies of the files in tabs, while the settings keep them.
 *
 * @remarks
 * While copies are off, nothing is kept and nothing is read back, and turning them off deletes
 * them all. Errors of the store never reach the caller: a copy that can't be kept is reported,
 * one that can't be read counts as missing.
 */
export class FileCopies {
  readonly #store: CopyStore;
  readonly #now: () => number;
  #enabled: boolean;

  /**
   * Creates the copies.
   *
   * @param store - Where they are kept.
   * @param enabled - Whether the settings keep copies.
   * @param now - Returns the time, in milliseconds since 1970. Replaced in tests.
   */
  constructor(store: CopyStore, enabled: boolean, now: () => number = Date.now) {
    this.#store = store;
    this.#enabled = enabled;
    this.#now = now;
  }

  /**
   * Whether copies are kept.
   *
   * @returns Whether they are.
   */
  get enabled(): boolean {
    return this.#enabled;
  }

  /**
   * Keeps a copy of the text of a tab's file, in place of an earlier one.
   *
   * @param id - The tab's id.
   * @param text - The text.
   * @returns Whether it was kept, or why not.
   */
  async keep(id: string, text: string): Promise<KeepResult> {
    if (!this.#enabled) return "off";
    try {
      await this.#store.put(id, { text, savedAt: this.#now() });
      log.debug("Stored a copy of tab {tab}", { tab: id, characters: text.length });
      return "kept";
    } catch (error) {
      log.warning("Could not store a copy of tab {tab} {error}", { tab: id, characters: text.length, error });
      return isQuotaError(error) ? "no-room" : "failed";
    }
  }

  /**
   * Returns the stored copy of a tab's file.
   *
   * @param id - The tab's id.
   * @returns The copy, or undefined if there is none, it can't be read, or copies are off.
   */
  async load(id: string): Promise<StoredCopy | undefined> {
    if (!this.#enabled) return undefined;
    try {
      return readStoredCopy(await this.#store.get(id));
    } catch (error) {
      log.warning("Could not read the stored copy of tab {tab} {error}", { tab: id, error });
      return undefined;
    }
  }

  /**
   * Deletes the copies of closed tabs.
   *
   * @param ids - The ids of the tabs.
   * @returns A promise that settles once they are deleted. Errors are ignored.
   */
  async forget(ids: readonly string[]): Promise<void> {
    if (ids.length === 0) return;
    try {
      await this.#store.remove(ids);
    } catch (error) {
      // A copy that stays behind goes with the next clean-up
      log.warning("Could not delete the copies of closed tabs {error}", { tabs: ids, error });
    }
  }

  /**
   * Deletes the copies of every tab but some, such as those of tabs closed while the workspace
   * was not open. While copies are off, it deletes them all.
   *
   * @param ids - The ids of the tabs whose copies stay.
   * @returns A promise that settles once the others are deleted. Errors are ignored.
   */
  async keepOnly(ids: ReadonlySet<string>): Promise<void> {
    if (!this.#enabled) {
      await clearCopies(this.#store);
      return;
    }
    try {
      const unused = (await this.#store.ids()).filter((id) => !ids.has(id));
      if (unused.length > 0) await this.#store.remove(unused);
      log.debug("Deleted {count} copies of tabs that are gone", { count: unused.length });
    } catch (error) {
      // Copies that stay behind go with the next clean-up
      log.warning("Could not delete the copies of tabs that are gone {error}", { error });
    }
  }

  /**
   * Turns copies on or off. Turning them off deletes them all.
   *
   * @param enabled - Whether copies are kept from now on.
   * @returns A promise that settles once the change is done.
   */
  async setEnabled(enabled: boolean): Promise<void> {
    if (enabled === this.#enabled) return;
    this.#enabled = enabled;
    if (!enabled) await clearCopies(this.#store);
  }
}
