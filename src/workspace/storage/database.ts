/** The database of the workspace, in the extension's own storage. */
const DATABASE = "code-language-beautifier";
const VERSION = 2;

/** The stores of the database. */
export const STORE = {
  /** The handles of files picked or dropped in Edge and Chrome, by the key their tab stores. */
  handles: "file-handles",
  /** The stored copies of the files in tabs, by the tab's id. */
  copies: "file-copies",
} as const;

/** The name of a store of the database. */
export type StoreName = (typeof STORE)[keyof typeof STORE];

/** The open database, once it was asked for. */
let database: Promise<IDBDatabase> | undefined;

/**
 * Opens the workspace's database, creating the stores it lacks.
 *
 * @returns The database.
 */
function openDatabase(): Promise<IDBDatabase> {
  database ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, VERSION);
    request.addEventListener("upgradeneeded", () => {
      for (const name of Object.values(STORE)) {
        if (!request.result.objectStoreNames.contains(name)) request.result.createObjectStore(name);
      }
    });
    request.addEventListener("success", () => {
      resolve(request.result);
    });
    request.addEventListener("error", () => {
      database = undefined;
      reject(request.error ?? new Error("The database could not be opened"));
    });
  });
  return database;
}

/**
 * Runs a request in a transaction of one store.
 *
 * @param name - The store.
 * @param mode - Whether the request only reads.
 * @param makeRequest - Makes the request from the store. Further requests it makes run in the same transaction.
 * @returns What the request gives, once its transaction is done.
 */
export async function inStore<T>(
  name: StoreName,
  mode: IDBTransactionMode,
  makeRequest: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(name, mode);
    const request = makeRequest(transaction.objectStore(name));
    transaction.addEventListener("complete", () => {
      resolve(request.result);
    });
    transaction.addEventListener("error", () => {
      reject(transaction.error ?? new Error("The transaction failed"));
    });
    transaction.addEventListener("abort", () => {
      reject(transaction.error ?? new Error("The transaction was aborted"));
    });
  });
}
