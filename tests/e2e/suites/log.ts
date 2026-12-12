/**
 * The log: the level chosen on the settings page, what the scripts keep, and clearing it.
 *
 * @packageDocumentation
 */
import type { Browser, Page } from "puppeteer-core";
import { ACTION, CHOICE_ROW, choiceAction } from "../../../src/view/actions.ts";
import { clickAction, SELECTOR, waitForElement, waitForStored, waitUntil } from "../page.ts";
import type { Check, Report } from "../report.ts";
import { openPage, openSample } from "./extension-pages.ts";

/** The sample whose page the test logs from. */
const SAMPLE = "json-features.json";

/** How long the test waits for an entry to be stored, in milliseconds: longer than a batch waits. */
const STORED_WITHIN_MS = 10_000;

/** An entry of the log, as the test reads it from the database. */
interface StoredEntry {
  /** The script that wrote it. */
  readonly script: string;
  /** Its level. */
  readonly level: string;
  /** Its message. */
  readonly message: string;
  /** Its properties. */
  readonly properties: Readonly<Record<string, unknown>>;
}

/**
 * Reads the entries of the log from the extension's database.
 *
 * @param page - A page of the extension.
 * @returns The entries, oldest first.
 */
function readLog(page: Page): Promise<StoredEntry[]> {
  return page.evaluate(
    () =>
      new Promise<StoredEntry[]>((resolve, reject) => {
        const request = indexedDB.open("code-language-beautifier-log");
        request.onerror = () => {
          reject(new Error("The log could not be opened"));
        };
        request.onsuccess = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains("entries")) {
            db.close();
            resolve([]);
            return;
          }
          const all = db.transaction("entries").objectStore("entries").getAll();
          all.onsuccess = () => {
            db.close();
            resolve(all.result as StoredEntry[]);
          };
        };
      }),
  );
}

/**
 * Waits until the log holds an entry.
 *
 * @param page - A page of the extension.
 * @param wanted - Tells the entry apart.
 * @returns Whether it was stored in time.
 */
async function waitForEntry(page: Page, wanted: (entry: StoredEntry) => boolean): Promise<boolean> {
  const deadline = Date.now() + STORED_WITHIN_MS;
  while (Date.now() < deadline) {
    if ((await readLog(page)).some(wanted)) return true;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  return false;
}

/**
 * Logs at Debug, checks that the settings page and a file's page keep what happens there, then
 * clears the log and resets the settings.
 *
 * @param browser - The browser with the extension.
 * @param report - Where results go.
 */
export async function testLog(browser: Browser, report: Report): Promise<void> {
  const name = "log";
  console.log(name);
  const opened = await openPage(browser, "options.html", "the settings page");
  if (!opened) return;
  const { page: options, errors } = opened;
  const check = report.checksOf(name);
  await waitForElement(options, SELECTOR.option);
  await clickAction(options, ACTION.clearLog);
  await clickAction(options, choiceAction(CHOICE_ROW.logLevel, "debug"));
  check("the level is stored", await waitForStored(options, "settings", { logLevel: "debug" }));
  check(
    "the settings page keeps the new level in the log",
    await waitForEntry(
      options,
      (entry) => entry.script === "options" && entry.message === "Log level changed from warning to debug",
    ),
  );

  await checkFilePage(browser, options, errors, check);
  await checkTimings(browser, options, errors, check);
  await options.close();
  // A new settings page counts the entries the others kept
  const again = await openPage(browser, "options.html", "the settings page");
  if (!again) return;
  await checkClearing(again.page, check);

  await clickAction(again.page, ACTION.resetSettings);
  await waitForStored(again.page, "settings", undefined);
  await again.page.close();
  const allErrors = [...errors, ...again.errors];
  check("no script errors", allErrors.length === 0, allErrors.join(" | "));
}

/**
 * Opens a file and clicks a button in it, and checks that the background script keeps what its
 * page logged.
 *
 * @param browser - The browser with the extension.
 * @param options - The settings page.
 * @param errors - Collects the script errors.
 * @param check - Records the checks.
 */
async function checkFilePage(browser: Browser, options: Page, errors: string[], check: Check): Promise<void> {
  const file = await openSample(browser, errors, SAMPLE);
  await clickAction(file, ACTION.expandAll);
  check(
    "a file's page keeps that the file opened",
    await waitForEntry(options, (entry) => entry.script === "content" && entry.message === `Opened ${SAMPLE} as JSON`),
  );
  check(
    "a file's page keeps the clicks on its buttons",
    await waitForEntry(options, (entry) => entry.script === "content" && entry.message === "Clicked expand-all"),
  );
  const entries = await readLog(options);
  const levels = new Set(entries.map(({ level }) => level));
  check("nothing below the level is kept", !levels.has("trace"), [...levels].join(", "));
  const opened = entries.find(({ message }) => message === `Opened ${SAMPLE} as JSON`);
  check(
    "addresses of files are shortened to their names",
    opened?.properties["url"] === `file:///…/${SAMPLE}` && !JSON.stringify(entries).includes("/samples/"),
    String(opened?.properties["url"]),
  );
  await file.close();
}

/**
 * Logs at Trace, opens the file again and checks that the steps of drawing it are timed.
 *
 * @param browser - The browser with the extension.
 * @param options - The settings page.
 * @param errors - Collects the script errors.
 * @param check - Records the checks.
 */
async function checkTimings(browser: Browser, options: Page, errors: string[], check: Check): Promise<void> {
  await clickAction(options, choiceAction(CHOICE_ROW.logLevel, "trace"));
  await waitForStored(options, "settings", { logLevel: "trace" });
  const file = await openSample(browser, errors, SAMPLE);
  check(
    "at Trace the steps of drawing a file are timed",
    await waitForEntry(
      options,
      (entry) => entry.script === "content" && /^Drew the tree in [\d.]+ ms$/.test(entry.message),
    ),
  );
  await file.close();
}

/**
 * Checks that a new settings page counts the entries, then clears them.
 *
 * @param options - The new settings page.
 * @param check - Records the checks.
 */
async function checkClearing(options: Page, check: Check): Promise<void> {
  await waitForElement(options, SELECTOR.option);
  const counted = await waitUntil(
    options,
    (selector) => {
      const button = document.querySelector<HTMLButtonElement>(selector);
      const text = button?.closest(".xb-option")?.textContent ?? "";
      return button?.disabled === false && /\d+ entr/.test(text);
    },
    `[data-action="${ACTION.downloadLog}"]`,
  );
  check("the settings page counts the entries", counted);
  await clickAction(options, ACTION.clearLog);
  const cleared = await waitUntil(
    options,
    (selector) => document.querySelector(selector)?.textContent === "Log cleared",
    SELECTOR.savedNote,
  );
  const remaining = (await readLog(options)).filter(({ script }) => script === "content");
  check("clearing deletes the entries", cleared && remaining.length === 0, String(remaining.length));
}
