import type { FileHandle } from "./file-access"

/** The database of the workspace, in the extension's own storage. */
const DATABASE = "code-language-beautifier"
const VERSION = 1
/** The handles of files picked or dropped in Edge and Chrome, by the key their tab stores. */
const HANDLES = "file-handles"

/** The open database, once it was asked for. */
let database: Promise<IDBDatabase> | undefined

/**
 * Opens the workspace's database, creating its stores the first time.
 *
 * @returns The database.
 */
function openDatabase(): Promise<IDBDatabase> {
  database ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, VERSION)
    request.addEventListener("upgradeneeded", () => {
      if (!request.result.objectStoreNames.contains(HANDLES)) request.result.createObjectStore(HANDLES)
    })
    request.addEventListener("success", () => {
      resolve(request.result)
    })
    request.addEventListener("error", () => {
      database = undefined
      reject(request.error ?? new Error("The database could not be opened"))
    })
  })
  return database
}

/**
 * Runs a request in a transaction of the handle store.
 *
 * @param mode - Whether the request only reads.
 * @param makeRequest - Makes the request from the store.
 * @returns What the request gives, once its transaction is done.
 */
async function inStore<T>(mode: IDBTransactionMode, makeRequest: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDatabase()
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(HANDLES, mode)
    const request = makeRequest(transaction.objectStore(HANDLES))
    transaction.addEventListener("complete", () => {
      resolve(request.result)
    })
    transaction.addEventListener("error", () => {
      reject(transaction.error ?? new Error("The transaction failed"))
    })
    transaction.addEventListener("abort", () => {
      reject(transaction.error ?? new Error("The transaction was aborted"))
    })
  })
}

/**
 * Keeps the handle of a file, so it can be read again when the workspace opens next time.
 *
 * @param key - The key its tab stores.
 * @param handle - The handle.
 * @returns A promise that settles once it is kept, and rejects if the browser cannot keep handles.
 */
export async function saveHandle(key: string, handle: FileHandle): Promise<void> {
  await inStore("readwrite", (store) => store.put(handle, key))
}

/**
 * Returns a kept handle.
 *
 * @param key - The key its tab stores.
 * @returns The handle, or undefined if none is kept under the key or the store cannot be read.
 */
export async function loadHandle(key: string): Promise<FileHandle | undefined> {
  try {
    const handle: unknown = await inStore("readonly", (store) => store.get(key))
    return handle instanceof Object && "getFile" in handle ? (handle as FileHandle) : undefined
  } catch {
    return undefined
  }
}

/**
 * Forgets kept handles, such as those of closed tabs.
 *
 * @param keep - Tells whether a handle is still needed, by its key.
 * @returns A promise that settles once the others are forgotten. Errors are ignored.
 */
export async function forgetHandles(keep: (key: string) => boolean): Promise<void> {
  try {
    const keys = await inStore("readonly", (store) => store.getAllKeys())
    const unused = keys.filter((key): key is string => typeof key === "string" && !keep(key))
    if (unused.length === 0) return
    await inStore("readwrite", (store) => {
      for (const key of unused.slice(1)) store.delete(key)
      return store.delete(unused[0] ?? "")
    })
  } catch {
    // Handles that stay behind are only a few bytes each, and go with the next clean-up
  }
}
