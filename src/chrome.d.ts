/**
 * The part of the extension API the extension uses: local storage, for the settings, the search
 * history and the tabs of the workspace, whether a page is in a private window, the language the
 * browser is shown in, and what the workspace needs to open and find its browser tab.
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

declare namespace chrome.runtime {
  /** Who sent a message. */
  interface MessageSender {
    /** The browser tab of the page that sent it, missing for the background script. */
    readonly tab?: chrome.tabs.Tab
  }

  /** Something that tells listeners about an event. */
  interface Event<Listener> {
    addListener(listener: Listener): void
    removeListener(listener: Listener): void
  }

  /**
   * Sends a message to the extension's other pages and its background script.
   *
   * @param message - The message, which must be serializable.
   * @returns The first answer. Rejects when no page listens.
   */
  function sendMessage(message: unknown): Promise<unknown>

  /**
   * Returns the address of a file of the extension.
   *
   * @param path - The file, such as `workspace.html`.
   * @returns The address.
   */
  function getURL(path: string): string

  /** Messages from the extension's other pages and scripts. Return true to answer later. */
  const onMessage: Event<
    (message: unknown, sender: MessageSender, sendResponse: (response?: unknown) => void) => boolean | undefined
  >
}

declare namespace chrome.tabs {
  /** A browser tab, as far as the extension sees it without the `tabs` permission. */
  interface Tab {
    readonly id?: number
    readonly windowId: number
  }

  /**
   * Opens a browser tab.
   *
   * @param properties - The address, and whether the tab comes to the front.
   * @returns The tab.
   */
  function create(properties: { url: string; active?: boolean }): Promise<Tab>

  /**
   * Returns the browser tab of the page that calls it.
   *
   * @returns The tab, or undefined outside a tab.
   */
  function getCurrent(): Promise<Tab | undefined>

  /**
   * Changes a browser tab, such as bringing it to the front of its window.
   *
   * @param id - The tab's id.
   * @param properties - What changes.
   * @returns The tab.
   */
  function update(id: number, properties: { active?: boolean; url?: string }): Promise<Tab | undefined>

  /**
   * Closes browser tabs.
   *
   * @param ids - The tabs' ids.
   * @returns A promise that settles once they are closed.
   */
  function remove(ids: number | readonly number[]): Promise<void>
}

declare namespace chrome.windows {
  /**
   * Changes a browser window, such as bringing it to the front.
   *
   * @param id - The window's id.
   * @param properties - What changes.
   * @returns The window.
   */
  function update(id: number, properties: { focused?: boolean }): Promise<unknown>
}

declare namespace chrome.action {
  /** Clicks on the extension's button in the browser's toolbar. */
  const onClicked: chrome.runtime.Event<() => void>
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
