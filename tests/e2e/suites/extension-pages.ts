/**
 * What the suites share: opening the extension's pages and the samples, storing tabs, and the menus.
 *
 * @packageDocumentation
 */
import path from "node:path";
import { pathToFileURL } from "node:url";
import type { Browser, Page } from "puppeteer-core";
import { type Action, actionSelector } from "../../../src/view/actions.ts";
import { openExtensionPage } from "../../tools/browser.ts";
import { ACTION_SELECTOR, SELECTOR, waitForElement, waitUntil } from "../page.ts";
import { OUT_DIR, sampleUrl } from "../paths.ts";

/** A page of the extension that a suite works on, and the script errors raised on it. */
export interface ExtensionPage {
  /** The page. */
  readonly page: Page;
  /** The script errors raised on it so far. */
  readonly errors: string[];
}

/** The selector of the menu that is open. */
export const OPEN_MENU = `${SELECTOR.menu}:popover-open`;

/**
 * Returns whether the browser is Firefox.
 *
 * @param browser - The browser with the extension.
 * @returns Whether it is Firefox.
 */
export async function isFirefox(browser: Browser): Promise<boolean> {
  return (await browser.version()).toLowerCase().startsWith("firefox");
}

/**
 * Opens a page of the extension in a new tab and collects its script errors.
 *
 * @param browser - The browser with the extension.
 * @param file - The page, such as `options.html`.
 * @param what - What the page is called when the suite is skipped.
 * @returns The page and its errors, or null if the browser does not let the test open it.
 */
export async function openPage(browser: Browser, file: string, what: string): Promise<ExtensionPage | null> {
  const errors: string[] = [];
  const page = await browser.newPage();
  page.on("pageerror", (error) => errors.push(String(error)));
  if (!(await openExtensionPage(page, file))) {
    console.log(`    skipped: this browser does not let the test open ${what}`);
    await page.close();
    return null;
  }
  return { page, errors };
}

/**
 * Opens a sample in a browser tab of its own and collects its script errors.
 *
 * @param browser - The browser with the extension.
 * @param errors - Collects the script errors.
 * @param file - The file name of the sample.
 * @returns The page, once it shows the file.
 */
export async function openSample(browser: Browser, errors: string[], file: string): Promise<Page> {
  const page = await browser.newPage();
  page.on("pageerror", (error) => errors.push(String(error)));
  await page.goto(sampleUrl(file));
  await waitForElement(page, SELECTOR.tree);
  return page;
}

/**
 * Opens the workspace for a suite. Skips Firefox, which does not let the workspace read files by their address.
 *
 * @param browser - The browser with the extension.
 * @returns The workspace and its errors, or null if the suite is skipped.
 */
export async function openWorkspace(browser: Browser): Promise<ExtensionPage | null> {
  if (await isFirefox(browser)) {
    console.log("    skipped: Firefox does not let the workspace read files by their address");
    return null;
  }
  return openPage(browser, "workspace.html", "the workspace");
}

/**
 * Gives the stored form of a tab that shows a file by its address.
 *
 * @param id - The id of the tab.
 * @param file - The full path of the file.
 * @param pinned - Whether the tab is pinned.
 * @returns The tab as the workspace stores it.
 */
export function storedTab(id: string, file: string, pinned = false): object {
  return { id, name: path.basename(file), location: { kind: "url", url: pathToFileURL(file).href }, pinned };
}

/**
 * Stores what the extension keeps and reloads the workspace, as when the browser starts again.
 *
 * @param page - The workspace.
 * @param stored - The values to store, such as `{ workspace }`.
 */
export async function restoreWorkspace(page: Page, stored: Record<string, unknown>): Promise<void> {
  await page.evaluate(async (values) => {
    await chrome.storage.local.set(values);
  }, stored);
  await reloadWorkspace(page);
}

/**
 * Reloads the workspace and waits until it shows the tree of the file in front.
 *
 * @param page - The workspace.
 * @throws When no tree shows, with what the workspace shows instead and the script errors it
 * raised. A screenshot of it is written to `tests/out/workspace-without-tree.png`.
 */
export async function reloadWorkspace(page: Page): Promise<void> {
  const errors: string[] = [];
  const onError = (error: unknown): void => {
    errors.push(String(error));
  };
  page.on("pageerror", onError);
  try {
    await page.reload();
    await waitForElement(page, `${SELECTOR.view}:not([hidden]) ${SELECTOR.tree}`);
  } catch (error) {
    await page.screenshot({ path: path.join(OUT_DIR, "workspace-without-tree.png") }).catch(() => undefined);
    const shown = await describeWorkspace(page);
    throw new Error(
      `After a reload the workspace shows no tree: ${shown}, script errors: ${JSON.stringify(errors)}, ${String(error)}`,
      { cause: error },
    );
  } finally {
    page.off("pageerror", onError);
  }
}

/**
 * Describes what the workspace shows: the note that it runs elsewhere, its tabs, the message of
 * the tab in front such as that its file is loading, the trees, the stored tabs, the held locks,
 * whether the page has loaded and whether it is in front.
 *
 * @param page - The workspace.
 * @returns The description.
 */
function describeWorkspace(page: Page): Promise<string> {
  return page
    .evaluate(
      async (s, a) => {
        const front = document.querySelector<HTMLElement>(`${s.tab}[aria-selected="true"]`);
        const message = Array.from(document.querySelectorAll(s.tabMessage)).find(
          (element) => !element.closest("[hidden]"),
        );
        const stored = (await chrome.storage.local.get("workspace"))["workspace"] as { tabs?: unknown[] } | undefined;
        const { held = [] } = await navigator.locks.query();
        return JSON.stringify({
          elsewhereNotice: document.querySelector(a.goToWorkspace) !== null,
          tabs: document.querySelectorAll(s.tab).length,
          front:
            front && `${front.querySelector(s.tabLabel)?.textContent ?? ""} (${front.dataset["mark"] ?? "no mark"})`,
          message: message?.textContent ?? null,
          trees: document.querySelectorAll(s.tree).length,
          shownTree: document.querySelector(`${s.view}:not([hidden]) ${s.tree}`) !== null,
          storedTabs: stored?.tabs?.length ?? 0,
          heldLocks: held.map((lock) => lock.name),
          readyState: document.readyState,
          visibility: document.visibilityState,
        });
      },
      SELECTOR,
      ACTION_SELECTOR,
    )
    .catch((error: unknown) => `it could not be read (${String(error)})`);
}

/**
 * Chooses a command of the open menu.
 *
 * @param page - The page with the menu.
 * @param action - The command.
 * @returns Whether the command was there.
 */
export function chooseInMenu(page: Page, action: Action): Promise<boolean> {
  return clickIn(page, `${OPEN_MENU} ${actionSelector(action)}`);
}

/**
 * Chooses the command of the open menu that shows a text, for commands named after a file or a group.
 *
 * @param page - The page with the menu.
 * @param text - What the command shows, such as `Add to Orders`.
 * @returns Whether the command was there.
 */
export function chooseTextInMenu(page: Page, text: string): Promise<boolean> {
  return page.evaluate(
    (selector, text) => {
      const entries = Array.from(document.querySelectorAll<HTMLElement>(`${selector} [role^="menuitem"]`));
      const entry = entries.find((each) => each.textContent === text);
      entry?.click();
      return entry !== undefined;
    },
    OPEN_MENU,
    text,
  );
}

/**
 * Clicks the element that matches a selector.
 *
 * @param page - The page.
 * @param selector - The selector.
 * @returns Whether the element was there.
 */
function clickIn(page: Page, selector: string): Promise<boolean> {
  return page.evaluate((selector) => {
    const element = document.querySelector<HTMLElement>(selector);
    element?.click();
    return element !== null;
  }, selector);
}

/**
 * Reads the names of the tabs.
 *
 * @param page - The workspace.
 * @returns The names, joined by commas.
 */
export function tabLabels(page: Page): Promise<string> {
  return page.$$eval(
    SELECTOR.tab,
    (tabs, labelSelector) => tabs.map((tab) => tab.querySelector(labelSelector)?.textContent ?? "").join(", "),
    SELECTOR.tabLabel,
  );
}

/**
 * Waits until the tabs have the given names.
 *
 * @param page - The workspace.
 * @param expected - The names, joined by commas as {@link tabLabels} gives them.
 * @returns Whether they had them in time.
 */
export function waitForTabLabels(page: Page, expected: string): Promise<boolean> {
  return waitUntil(
    page,
    (tab, label, expected) =>
      Array.from(document.querySelectorAll(tab), (each) => each.querySelector(label)?.textContent ?? "").join(", ") ===
      expected,
    SELECTOR.tab,
    SELECTOR.tabLabel,
    expected,
  );
}

/**
 * Waits until the tab in front shows a file.
 *
 * @param page - The workspace.
 * @param file - The name of the file.
 * @returns Whether it showed it in time.
 */
export function waitForShownFile(page: Page, file: string): Promise<boolean> {
  return waitUntil(
    page,
    (selector, expected) => document.querySelector(selector)?.textContent === expected,
    `${SELECTOR.view}:not([hidden]) ${SELECTOR.fileName}`,
    file,
  );
}

/**
 * Finds a tab by its name.
 *
 * @param page - The workspace.
 * @param label - The name of the tab.
 * @returns A selector of the tab.
 */
export async function tabNamed(page: Page, label: string): Promise<string> {
  const labels = await page.$$eval(
    SELECTOR.tab,
    (elements, labelSelector) => elements.map((tab) => tab.querySelector(labelSelector)?.textContent ?? ""),
    SELECTOR.tabLabel,
  );
  return `${SELECTOR.tab}:nth-child(${String(labels.indexOf(label) + 1)})`;
}

/**
 * Reads the name of the file the tab in front shows.
 *
 * @param page - The workspace.
 * @returns The file name, or an empty string if no file is shown.
 */
export function shownFile(page: Page): Promise<string> {
  return page
    .$eval(`${SELECTOR.view}:not([hidden]) ${SELECTOR.fileName}`, (element) => element.textContent)
    .catch(() => "");
}

/**
 * Removes what a suite stored, so the next suite starts afresh.
 *
 * @param page - A page of the extension.
 * @param keys - The stored values to remove.
 */
export async function forgetStored(page: Page, keys: readonly string[]): Promise<void> {
  await page.evaluate(async (names) => {
    await chrome.storage.local.remove(names);
  }, keys);
}
