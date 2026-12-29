/**
 * The part of the extension API the extension uses: local storage, for the settings, the search
 * history and the tabs of the workspace, whether a page is in a private window, the language the
 * browser is shown in, what the workspace needs to open and find its browser tab, the new browser
 * tabs that open local files, running the view in the page of a response, and the websites the
 * extension has permission for.
 *
 * @remarks
 * Declared here instead of adding the whole `@types/chrome` package for a few members.
 *
 * @packageDocumentation
 */
declare namespace chrome {
  /** Facts about the extension's context. Missing where the browser does not offer it to content scripts. */
  const extension:
    | {
        readonly inIncognitoContext: boolean;
        /** Whether the extension may read local files by their address. Not in content scripts. Always false in Firefox. */
        readonly isAllowedFileSchemeAccess?: () => Promise<boolean>;
      }
    | undefined;
  /** The language of the browser itself. Missing where the browser does not offer it. */
  const i18n:
    | {
        /** Returns the language the browser is shown in, such as `en-US`. */
        getUILanguage(): string;
      }
    | undefined;
}

declare namespace chrome.runtime {
  /** Who sent a message. */
  interface MessageSender {
    /** The browser tab of the page that sent it, missing for the background script. */
    readonly tab?: chrome.tabs.Tab;
  }

  /** Something that tells listeners about an event. */
  interface Event<Listener> {
    addListener(listener: Listener): void;
    removeListener(listener: Listener): void;
  }

  /**
   * Sends a message to the extension's other pages and its background script.
   *
   * @param message - The message, which must be serializable.
   * @returns The first answer. Rejects when no page listens.
   */
  function sendMessage(message: unknown): Promise<unknown>;

  /**
   * Returns the extension's manifest, as the browser read it.
   *
   * @returns The manifest. Only the fields the extension reads are typed.
   */
  function getManifest(): {
    readonly version: string;
    readonly content_scripts?: readonly { readonly matches?: readonly string[] }[];
  };

  /**
   * Returns the address of a file of the extension.
   *
   * @param path - The file, such as `workspace.html`.
   * @returns The address.
   */
  function getURL(path: string): string;

  /** The extension was installed or updated, or the browser was. */
  const onInstalled: Event<() => void>;

  /** The browser started. */
  const onStartup: Event<() => void>;

  /** Messages from the extension's other pages and scripts. Return true to answer later. */
  const onMessage: Event<
    (message: unknown, sender: MessageSender, sendResponse: (response?: unknown) => void) => boolean | undefined
  >;
}

declare namespace chrome.permissions {
  /** What the extension has permission for, or asks for. */
  interface Permissions {
    /** The patterns of the addresses, such as `*://api.example.com/*`. */
    readonly origins?: readonly string[];
  }

  /**
   * Returns every permission the extension has now.
   *
   * @returns The permissions.
   */
  function getAll(): Promise<Permissions>;

  /**
   * Asks the user for permissions. Only while a click in a page of the extension is handled.
   *
   * @param permissions - What to ask for, among the optional ones of the manifest.
   * @returns Whether the user allowed it.
   */
  function request(permissions: Permissions): Promise<boolean>;

  /**
   * Gives up optional permissions.
   *
   * @param permissions - Which ones.
   * @returns Whether they were given up.
   */
  function remove(permissions: Permissions): Promise<boolean>;

  /** Permissions the user allowed, here or in the browser's settings. */
  const onAdded: chrome.runtime.Event<() => void>;

  /** Permissions that were given up or taken away. */
  const onRemoved: chrome.runtime.Event<() => void>;
}

declare namespace chrome.tabs {
  /** A browser tab, as far as the extension sees it without the `tabs` permission. */
  interface Tab {
    /** Tells the tab apart from the others. Missing for tabs that are no browser tabs, such as devtools. */
    readonly id?: number;
    /** The window the tab is in. */
    readonly windowId: number;
    /** Its place in its window, from 0. */
    readonly index: number;
    /** Whether it is in a private window. */
    readonly incognito: boolean;
    /** The address the tab shows. Only for addresses the extension has permission for, and empty while a new tab still loads its first page. */
    readonly url?: string;
    /** The address the tab is loading. Only for addresses the extension has permission for, and only in Edge and Chrome. */
    readonly pendingUrl?: string;
  }

  /** New browser tabs. */
  const onCreated: chrome.runtime.Event<(tab: Tab) => void>;

  /** Closed browser tabs, by their id. */
  const onRemoved: chrome.runtime.Event<(tabId: number) => void>;

  /**
   * Opens a browser tab.
   *
   * @param properties - The address, whether the tab comes to the front, and its window and place there.
   * @returns The tab.
   */
  function create(properties: { url: string; active?: boolean; windowId?: number; index?: number }): Promise<Tab>;

  /**
   * Returns the browser tab of the page that calls it.
   *
   * @returns The tab, or undefined outside a tab.
   */
  function getCurrent(): Promise<Tab | undefined>;

  /**
   * Changes a browser tab, such as bringing it to the front of its window.
   *
   * @param id - The tab's id.
   * @param properties - What changes.
   * @returns The tab.
   */
  function update(id: number, properties: { active?: boolean; url?: string }): Promise<Tab | undefined>;

  /**
   * Closes browser tabs.
   *
   * @param ids - The tabs' ids.
   * @returns A promise that settles once they are closed.
   */
  function remove(ids: number | readonly number[]): Promise<void>;
}

declare namespace chrome.windows {
  /**
   * Changes a browser window, such as bringing it to the front.
   *
   * @param id - The window's id.
   * @param properties - What changes.
   * @returns The window.
   */
  function update(id: number, properties: { focused?: boolean }): Promise<unknown>;
}

declare namespace chrome.action {
  /** Clicks on the extension's button in the browser's toolbar, with the browser tab in front. */
  const onClicked: chrome.runtime.Event<(tab: chrome.tabs.Tab) => void>;
}

declare namespace chrome.scripting {
  /** The page of a browser tab. */
  interface Target {
    /** The browser tab's id. */
    readonly tabId: number;
  }

  /**
   * Runs a function, or files of the extension, in a page the extension has access to.
   *
   * @param injection - The page, and what runs there. With `injectImmediately` it doesn't wait until the page is read.
   * @returns What the function returned. Rejects when the extension has no access to the page.
   */
  function executeScript<Result>(
    injection: { target: Target; injectImmediately?: boolean } & (
      { func: () => Result } | { files: readonly string[] }
    ),
  ): Promise<{ readonly result?: Result }[]>;

  /** A script that runs on every page of some websites, like those in the manifest. */
  interface RegisteredScript {
    /** Tells it apart from the others. */
    readonly id: string;
    /** The patterns of the websites. */
    readonly matches: readonly string[];
    /** Its files. */
    readonly js: readonly string[];
    /** When it runs. */
    readonly runAt: "document_start" | "document_end" | "document_idle";
  }

  /**
   * Registers scripts, which stay registered until the extension is updated.
   *
   * @param scripts - The scripts, whose ids must be new.
   */
  function registerContentScripts(scripts: readonly RegisteredScript[]): Promise<void>;

  /**
   * Returns the registered scripts.
   *
   * @param filter - The ids to look for.
   * @returns The scripts.
   */
  function getRegisteredContentScripts(filter: { ids: readonly string[] }): Promise<RegisteredScript[]>;

  /**
   * Removes registered scripts. Rejects when one is not registered.
   *
   * @param filter - The ids of the scripts.
   */
  function unregisterContentScripts(filter: { ids: readonly string[] }): Promise<void>;

  /**
   * Adds stylesheets of the extension to a page.
   *
   * @param injection - The page and the files.
   */
  function insertCSS(injection: { target: Target; files: readonly string[] }): Promise<void>;

  /**
   * Takes stylesheets out of a page again.
   *
   * @param injection - The page and the files, as they were added.
   */
  function removeCSS(injection: { target: Target; files: readonly string[] }): Promise<void>;
}

declare namespace chrome.storage {
  /** A storage area. */
  interface StorageArea {
    /** Reads the items with the given keys, or every item for null. */
    get(keys: string | readonly string[] | null): Promise<Record<string, unknown>>;
    /** Writes items, replacing those with the same keys. */
    set(items: Record<string, unknown>): Promise<void>;
    /** Removes the items with the given keys. */
    remove(keys: string | readonly string[]): Promise<void>;
  }

  /** Storage that stays on this device. */
  const local: StorageArea;

  /** Storage that lasts until the browser closes, which only the extension's own pages and background script can use. */
  const session: StorageArea;

  /** How an item changed. */
  interface StorageChange {
    /** The value before the change, missing if the item is new. */
    readonly oldValue?: unknown;
    /** The value after the change, missing if the item was removed. */
    readonly newValue?: unknown;
  }

  /** Changes of stored items, with the name of the area they are in, such as `session`. */
  const onChanged: chrome.runtime.Event<(changes: Record<string, StorageChange>, areaName: string) => void>;
}
