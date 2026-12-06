/**
 * The part of the extension API the extension uses: local storage, for the settings page.
 *
 * @remarks
 * Declared here instead of adding the whole `@types/chrome` package for two methods.
 *
 * @packageDocumentation
 */
declare namespace chrome.storage {
  /** A storage area. */
  interface StorageArea {
    /** Reads the items with the given keys. */
    get(keys: string | readonly string[]): Promise<Record<string, unknown>>
    /** Writes items, replacing those with the same keys. */
    set(items: Record<string, unknown>): Promise<void>
    /** Removes the items with the given keys. */
    remove(keys: string | readonly string[]): Promise<void>
  }

  /** Storage that stays on this device. */
  const local: StorageArea
}
