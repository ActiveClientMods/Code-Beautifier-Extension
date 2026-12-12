/**
 * The searches each file keeps, and the list that offers them again.
 *
 * @packageDocumentation
 */
import path from "node:path";
import type { Browser, Page } from "puppeteer-core";
import { openExtensionPage } from "../../tools/browser.ts";
import { ACTION_SELECTOR, clickAction, SELECTOR, waitForElement, waitForStored, waitUntil } from "../page.ts";
import { OUT_DIR } from "../paths.ts";
import type { Check, Report } from "../report.ts";
import { openPage, openSample } from "./extension-pages.ts";
import { ACTION, actionSelector, CHOICE_ROW, choiceAction, searchOptionAction } from "../../../src/view/actions.ts";

/** Opens a sample in a browser tab of its own and waits until it is shown. */
type OpenFile = (file: string) => Promise<Page>;

/** What the empty search box offers: the earlier searches, and the heading above them. */
interface Offered {
  /** The texts of the earlier searches, in the order offered. */
  readonly texts: string[];
  /** The heading above them. */
  readonly heading: string;
}

/**
 * Runs searches in two files and checks that the empty search box offers them again, that an
 * earlier search runs with its switches, that entries can be removed, and that the settings
 * page clears the history and can turn it off.
 *
 * @param browser - The browser with the extension.
 * @param report - Where results go.
 */
export async function testSearchHistory(browser: Browser, report: Report): Promise<void> {
  const name = "search history";
  console.log(name);
  const opened = await openPage(browser, "options.html", "the settings page");
  if (!opened) return;
  const { page: options, errors } = opened;
  const check = report.checksOf(name);
  await waitForElement(options, SELECTOR.option);
  await clickAction(options, ACTION.clearSearchHistory);
  const open: OpenFile = async (file) => {
    const page = await openSample(browser, errors, file);
    await historyRead(page);
    return page;
  };

  await checkOwnSearches(options, open, check);
  await checkOtherFiles(open, check);
  await checkClearing(options, open, check);
  await checkTurningOff(options, open, check);
  await clickAction(options, ACTION.resetSettings);
  await waitForStored(options, "settings", undefined);
  await options.close();
  check("no script errors", errors.length === 0, errors.join(" | "));
}

/**
 * Checks that a file offers its own searches again, and that an earlier search runs with its switches.
 *
 * @param options - The settings page, which reads the stored searches.
 * @param open - Opens a sample.
 * @param check - Records the checks.
 */
async function checkOwnSearches(options: Page, open: OpenFile, check: Check): Promise<void> {
  const first = await open("einvoice-ubl-simple.xml");
  await search(first, "Seller");
  await clickAction(first, searchOptionAction("regex"));
  await search(first, "cbc:I[D]");
  await clickAction(first, searchOptionAction("regex"));
  // The searches are stored after they ran, so the reload must wait for that
  await waitForStored(options, "searchHistory", {
    [first.url()]: { searches: [{ text: "cbc:I[D]" }, { text: "Seller" }] },
  });
  await first.reload();
  await waitForElement(first, SELECTOR.tree);
  await historyRead(first);
  const own = await offered(first);
  check(
    "the empty search box offers the file's searches, newest first",
    own.texts.join() === "cbc:I[D],Seller",
    own.texts.join(),
  );
  await first.screenshot({ path: path.join(OUT_DIR, "search-history.png") });
  await first.keyboard.press("ArrowDown");
  await first.keyboard.press("Enter");
  const rerun = await first.evaluate(
    (s, regexSwitch) => ({
      value: document.querySelector<HTMLInputElement>(s.searchInput)?.value ?? "",
      counter: document.querySelector(s.searchCounter)?.textContent ?? "",
      regex: document.querySelector(regexSwitch)?.getAttribute("aria-pressed") ?? "",
    }),
    SELECTOR,
    actionSelector(searchOptionAction("regex")),
  );
  check("Enter runs an earlier search", rerun.value === "cbc:I[D]" && /^1 of \d+$/.test(rerun.counter), rerun.counter);
  check("an earlier search runs with its switches", rerun.regex === "true", rerun.regex);
  await first.close();
}

/**
 * Checks that another file offers the searches of other files, and that one can be removed.
 *
 * @param open - Opens a sample.
 * @param check - Records the checks.
 */
async function checkOtherFiles(open: OpenFile, check: Check): Promise<void> {
  const second = await open("sample.xml");
  const elsewhere = await offered(second);
  check("searches of other files are offered", elsewhere.heading === "Recent in other files", elsewhere.heading);
  check("searches of other files are listed", elsewhere.texts.join() === "cbc:I[D],Seller", elsewhere.texts.join());
  await second.click(`${SELECTOR.historyOption} ${actionSelector(ACTION.removeSearch)}`);
  // The list is drawn again once the removal is stored
  await waitUntil(
    second,
    (selector) => Array.from(document.querySelectorAll(selector), (text) => text.textContent).join() === "Seller",
    SELECTOR.historyText,
  );
  const removed = await second.$$eval(SELECTOR.historyText, (texts) => texts.map((text) => text.textContent).join());
  check("a search can be removed from the list", removed === "Seller", removed);
  await second.close();
}

/**
 * Checks that the settings page counts the stored searches and clears them.
 *
 * @param options - The settings page.
 * @param open - Opens a sample.
 * @param check - Records the checks.
 */
async function checkClearing(options: Page, open: OpenFile, check: Check): Promise<void> {
  const stored = await historyUsage(options);
  check("the settings page counts the stored searches", stored.includes("1 search in 1 file is stored"), stored);
  await clickAction(options, ACTION.clearSearchHistory);
  await waitForStored(options, "searchHistory", undefined);
  const cleared = await open("einvoice-ubl-simple.xml");
  const none = await offered(cleared);
  check("the settings page clears the history", none.texts.length === 0, none.texts.join());
  await cleared.close();
}

/**
 * Checks that nothing is stored once searches are not remembered.
 *
 * @param options - The settings page.
 * @param open - Opens a sample.
 * @param check - Records the checks.
 */
async function checkTurningOff(options: Page, open: OpenFile, check: Check): Promise<void> {
  await clickAction(options, choiceAction(CHOICE_ROW.rememberSearches, "off"));
  // The file opened next reads the setting
  await waitForStored(options, "settings", { rememberSearches: false });
  const perFileOff = await options.$eval(
    actionSelector(ACTION.searchesPerFile),
    (input) => (input as HTMLInputElement).disabled,
  );
  check("the number of searches per file is off while searches are not remembered", perFileOff);
  const off = await open("einvoice-ubl-simple.xml");
  await search(off, "Seller");
  await off.close();
  const notStored = await historyUsage(options);
  check("nothing is stored with Remember searches off", notStored.includes("No searches are stored"), notStored);
}

/**
 * Runs a search.
 *
 * @param page - The page of a file.
 * @param text - What to search for.
 */
async function search(page: Page, text: string): Promise<void> {
  await page.click(SELECTOR.searchInput, { count: 3 });
  await page.keyboard.type(text);
  await page.keyboard.press("Enter");
}

/**
 * Empties the search box and reads what it offers.
 *
 * @param page - The page of a file.
 * @returns The earlier searches and their heading.
 */
async function offered(page: Page): Promise<Offered> {
  await page.$eval(SELECTOR.searchInput, (input) => {
    (input as HTMLInputElement).blur();
    (input as HTMLInputElement).value = "";
  });
  await page.click(SELECTOR.searchInput);
  return page.evaluate(
    (s) => ({
      texts: Array.from(document.querySelectorAll(`${s.history}:not([hidden]) ${s.historyText}`), (e) => e.textContent),
      heading: document.querySelector(`${s.history}:not([hidden]) ${s.historyHeading}`)?.textContent ?? "",
    }),
    SELECTOR,
  );
}

/**
 * Opens the settings page again and reads the row of the search history.
 *
 * @param options - The settings page.
 * @returns The text of the row, which says how many searches are stored.
 */
async function historyUsage(options: Page): Promise<string> {
  await openExtensionPage(options, "options.html");
  await waitForElement(options, SELECTOR.option);
  // The row says how many searches are stored once it has read them
  await waitUntil(
    options,
    (button) => document.querySelector(button)?.closest("section")?.textContent.includes(" stored") === true,
    ACTION_SELECTOR.clearSearchHistory,
  );
  return options.$eval(
    actionSelector(ACTION.clearSearchHistory),
    (button) => button.closest("section")?.textContent ?? "",
  );
}

/**
 * Waits until the search box of a file has read the stored searches.
 *
 * @param page - The page of a file.
 */
async function historyRead(page: Page): Promise<void> {
  await waitUntil(
    page,
    (selector) => document.querySelector(selector)?.getAttribute("aria-busy") === "false",
    SELECTOR.history,
  );
}
