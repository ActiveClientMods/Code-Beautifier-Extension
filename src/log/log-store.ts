/**
 * Where the log is kept: a database of its own in the extension's IndexedDB, on this device.
 *
 * @remarks
 * Only the extension's own pages and its background script can open it. The content script runs
 * in the page of a file, which has no access to it, so it sends its entries to the background
 * script, which keeps them here. The log keeps the newest {@link MAX_ENTRIES} entries of the
 * last {@link MAX_AGE_MS}, so it never grows without end: each write deletes what is beyond that.
 *
 * @packageDocumentation
 */
import { type LogEntry, readEntry } from "./entry";

/** The database of the log. It is apart from the workspace's, so the two never wait for each other. */
const DATABASE = "code-language-beautifier-log";
const VERSION = 1;
const STORE = "entries";

/** At most this many entries are kept. Older ones are deleted. */
export const MAX_ENTRIES = 20_000;

/** Entries older than this, in milliseconds, are deleted: a week. */
export const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

/** Keeps the entries of the log and gives them back. */
export interface LogStore {
  /** Adds entries, and deletes those beyond the newest {@link MAX_ENTRIES} of the last {@link MAX_AGE_MS}. */
  readonly add: (entries: readonly LogEntry[]) => Promise<void>;
  /** Returns every entry kept, oldest first. */
  readonly read: () => Promise<LogEntry[]>;
  /** Returns how many entries are kept. */
  readonly count: () => Promise<number>;
  /** Deletes every entry. */
  readonly clear: () => Promise<void>;
}

/** The open database, once it was asked for. */
let database: Promise<IDBDatabase> | undefined;

/**
 * Opens the database of the log, creating its store the first time.
 *
 * @returns The database.
 */
function openDatabase(): Promise<IDBDatabase> {
  database ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, VERSION);
    request.addEventListener("upgradeneeded", () => {
      request.result.createObjectStore(STORE, { autoIncrement: true });
    });
    request.addEventListener("success", () => {
      resolve(request.result);
    });
    request.addEventListener("error", () => {
      database = undefined;
      reject(request.error ?? new Error("The log could not be opened"));
    });
  });
  return database;
}

/**
 * Runs requests in one transaction of the store.
 *
 * @param mode - Whether the requests only read.
 * @param makeRequest - Makes the requests from the store, and returns the one whose result is wanted.
 * @returns The result of that request, once the transaction is done.
 */
async function inStore<T>(mode: IDBTransactionMode, makeRequest: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, mode);
    const request = makeRequest(transaction.objectStore(STORE));
    transaction.addEventListener("complete", () => {
      resolve(request.result);
    });
    transaction.addEventListener("error", () => {
      reject(transaction.error ?? new Error("The log could not be written"));
    });
    transaction.addEventListener("abort", () => {
      reject(transaction.error ?? new Error("Writing the log was aborted"));
    });
  });
}

/**
 * Deletes the oldest entries while there are more than {@link MAX_ENTRIES}, and those older
 * than {@link MAX_AGE_MS}. Entries are kept in the order they were added, which is the order of
 * their times, so it stops at the first entry it keeps.
 *
 * @param store - The store, in a transaction that writes.
 * @param now - The time now, in milliseconds since 1970.
 */
function trim(store: IDBObjectStore, now: number): void {
  const counted = store.count();
  counted.addEventListener("success", () => {
    let excess = counted.result - MAX_ENTRIES;
    const cursor = store.openCursor();
    cursor.addEventListener("success", () => {
      const at = cursor.result;
      if (!at) return;
      const time = readEntry(at.value)?.time ?? 0;
      if (excess <= 0 && time >= now - MAX_AGE_MS) return;
      at.delete();
      excess -= 1;
      at.continue();
    });
  });
}

/** The log in the extension's IndexedDB. */
export const indexedLogStore: LogStore = {
  add: (entries) =>
    inStore("readwrite", (store) => {
      for (const entry of entries) store.add(entry);
      trim(store, Date.now());
      return store.count();
    }).then(() => undefined),
  read: async () => {
    const values = await inStore("readonly", (store) => store.getAll());
    return values.flatMap((value: unknown) => readEntry(value) ?? []);
  },
  count: () => inStore("readonly", (store) => store.count()),
  clear: () => inStore("readwrite", (store) => store.clear()).then(() => undefined),
};
