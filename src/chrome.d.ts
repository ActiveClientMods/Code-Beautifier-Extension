/**
 * The part of the extension API the extension uses: local storage, for the settings and the
 * search history, whether a page is in a private window, and the language the browser is shown in.
 *
 * @remarks
 * Declared here instead of adding the whole `@types/chrome` package for a few members.
 *
 * @packageDocumentation
 */
declare namespace chrome {
  /** Facts about the extension's context. Missing where the browser does not offer it to content scripts. */
  const extension: { readonly inIncognitoContext: boolean } | undefined
  /** The language of the browser itself. Missing where the browser does not offer it. */
  const i18n:
    | {
        /** Returns the language the browser is shown in, such as `en-US`. */
        getUILanguage(): string
      }
    | undefined
}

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
