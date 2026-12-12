import { getLog } from "../../log/logging";
import { inStore, STORE } from "./database";
import type { FileHandle } from "./file-access";

/** The logger of what the workspace stores. */
const log = getLog("workspace", "storage");

/**
 * Keeps the handle of a file, so it can be read again when the workspace opens next time.
 *
 * @param key - The key its tab stores.
 * @param handle - The handle.
 * @returns A promise that settles once it is kept, and rejects if the browser cannot keep handles.
 */
export async function saveHandle(key: string, handle: FileHandle): Promise<void> {
  await inStore(STORE.handles, "readwrite", (store) => store.put(handle, key));
}

/**
 * Returns a kept handle.
 *
 * @param key - The key its tab stores.
 * @returns The handle, or undefined if none is kept under the key or the store cannot be read.
 */
export async function loadHandle(key: string): Promise<FileHandle | undefined> {
  try {
    const handle: unknown = await inStore(STORE.handles, "readonly", (store) => store.get(key));
    return handle instanceof Object && "getFile" in handle ? (handle as FileHandle) : undefined;
  } catch (error) {
    log.warning("Could not read the handle of a file {error}", { key, error });
    return undefined;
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
    const keys = await inStore(STORE.handles, "readonly", (store) => store.getAllKeys());
    const unused = keys.filter((key): key is string => typeof key === "string" && !keep(key));
    if (unused.length === 0) return;
    await inStore(STORE.handles, "readwrite", (store) => {
      for (const key of unused.slice(1)) store.delete(key);
      return store.delete(unused[0] ?? "");
    });
    log.debug("Forgot {count} handles of closed tabs", { count: unused.length });
  } catch (error) {
    // Handles that stay behind are only a few bytes each, and go with the next clean-up
    log.debug("Could not forget the handles of closed tabs {error}", { error });
  }
}
