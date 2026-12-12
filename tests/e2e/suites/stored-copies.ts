/**
 * Stored copies of files, and the notes of tabs whose file moved, changed or can't be read.
 *
 * @packageDocumentation
 */
import fs from "node:fs";
import path from "node:path";
import type { Browser, Page } from "puppeteer-core";
import { openExtensionPage } from "../../tools/browser.ts";
import {
  ACTION_SELECTOR,
  animationsDone,
  clickAction,
  SELECTOR,
  waitForElement,
  waitForStored,
  waitUntil,
} from "../page.ts";
import { OUT_DIR } from "../paths.ts";
import type { Check, Report } from "../report.ts";
import { forgetStored, openWorkspace, restoreWorkspace, storedTab } from "./extension-pages.ts";
import { ACTION, actionSelector, CHOICE_ROW, choiceAction } from "../../../src/view/actions.ts";

/** The selector of the tree that is shown. */
const SHOWN_TREE = `${SELECTOR.view}:not([hidden]) ${SELECTOR.tree}`;

/** The selector of the note over a stored copy that is shown. */
const SHOWN_NOTE = `${SELECTOR.view}:not([hidden]) ${SELECTOR.copyNote}`;

/**
 * Checks stored copies of the files in tabs: a file is stored when its tab shows it, a file that
 * changed shows its copy with a note and a mark, the file as it is now opens in a new tab or in
 * place of the copy, a file that is gone shows its copy, closing a tab deletes its copy, and the
 * settings page counts and clears them.
 *
 * @param browser - The browser with the extension.
 * @param report - Collects the results.
 */
export async function testStoredCopies(browser: Browser, report: Report): Promise<void> {
  const name = "stored copies";
  console.log(name);
  const opened = await openWorkspace(browser);
  if (!opened) return;
  const { page, errors } = opened;
  const check = report.checksOf(name);
  // The file is changed and then deleted on disk by the test itself
  const file = path.join(OUT_DIR, "stored-copy-invoice.xml");
  fs.writeFileSync(file, "<Invoice><ID>A-1</ID></Invoice>\n");

  await restoreWorkspace(page, {
    settings: { keepFileCopies: true },
    workspace: { tabs: [{ ...storedTab("a", file), name: "invoice.xml" }], activeId: "a" },
  });
  await waitForText(page, "A-1");
  const first = await storedCopies(page);
  check("the file a tab shows is stored", first["a"]?.includes("A-1") === true, JSON.stringify(first));

  await checkChangedFile(page, check, file);
  await checkGoneFile(page, check, file);
  await checkSettingsPage(browser, page, check, errors);

  check("no script errors", errors.length === 0, errors.join(" | "));
  await forgetStored(page, ["settings", "workspace"]);
  await page.close();
}

/**
 * Checks a file that changed on disk: its tab shows the copy with a note, and the file as it is
 * now opens in a new tab or in place of the copy.
 *
 * @param page - The workspace.
 * @param check - Records the checks.
 * @param file - The path of the file.
 */
async function checkChangedFile(page: Page, check: Check, file: string): Promise<void> {
  fs.writeFileSync(file, "<Invoice><ID>B-2</ID></Invoice>\n");
  await page.reload();
  await waitForElement(page, SHOWN_NOTE);
  check(
    "a file that changed shows its stored copy, says so and marks its tab",
    (await noteTitle(page)) === "invoice.xml changed since it was stored" &&
      (await shownText(page)).includes("A-1") &&
      (await marks(page)) === "stored-copy",
    `${await noteTitle(page)} · ${await marks(page)}`,
  );
  await animationsDone(page);
  await page.screenshot({ path: path.join(OUT_DIR, "stored-copy.png") });

  await page.click(`${SHOWN_NOTE} ${actionSelector(ACTION.openFileNowInNewTab)}`);
  await waitForText(page, "B-2");
  check(
    "the file as it is now opens in a new tab, and the copy stays in its own",
    (await page.$$(SELECTOR.tab)).length === 2 && (await marks(page)) === "stored-copy, -",
    await marks(page),
  );

  await page.click(`${SELECTOR.tab}:nth-child(1)`);
  await waitForText(page, "A-1");
  await page.click(`${SHOWN_NOTE} ${actionSelector(ACTION.showFileNow)}`);
  await waitForText(page, "B-2");
  const replaced = await storedCopies(page);
  check(
    "Show the file as it is now takes the place of the copy, which is stored again",
    (await noteTitle(page)) === "" && (await marks(page)) === "-, -" && replaced["a"]?.includes("B-2") === true,
    `${await marks(page)} · ${JSON.stringify(replaced)}`,
  );
}

/**
 * Checks a file that is gone from disk: its tab shows the copy, keeping the copy takes the note
 * away, and closing the tab deletes the copy.
 *
 * @param page - The workspace.
 * @param check - Records the checks.
 * @param file - The path of the file.
 */
async function checkGoneFile(page: Page, check: Check, file: string): Promise<void> {
  fs.unlinkSync(file);
  await page.reload();
  await waitForElement(page, SHOWN_NOTE);
  check(
    "a file that is gone shows its stored copy and says so",
    (await noteTitle(page)) === "invoice.xml can't be read" && (await shownText(page)).includes("B-2"),
    await noteTitle(page),
  );
  await page.click(`${SHOWN_NOTE} ${actionSelector(ACTION.keepStoredCopy)}`);
  check(
    "Keep the copy takes the note away, and the tab stays marked",
    (await page.$$(SELECTOR.copyNote)).length === 0 && (await marks(page)).startsWith("stored-copy"),
    await marks(page),
  );

  await page.click(`${SELECTOR.tab}:nth-child(1) ${SELECTOR.tabClose}`);
  await waitUntil(page, (selector) => document.querySelectorAll(selector).length === 1, SELECTOR.tab);
  const afterClose = Object.keys(await storedCopies(page));
  check("closing a tab deletes its copy", afterClose.length === 1 && !afterClose.includes("a"), afterClose.join());
}

/**
 * Checks that the settings page counts the stored copies, clears them and switches them off.
 *
 * @param browser - The browser with the extension.
 * @param page - The workspace, to read the stored copies.
 * @param check - Records the checks.
 * @param errors - Collects the script errors of the settings page.
 */
async function checkSettingsPage(browser: Browser, page: Page, check: Check, errors: string[]): Promise<void> {
  const options = await browser.newPage();
  options.on("pageerror", (error) => errors.push(String(error)));
  if (!(await openExtensionPage(options, "options.html"))) {
    console.log("    skipped the settings page: this browser does not let the test open it");
    await options.close();
    return;
  }
  const usage = (): Promise<string> =>
    options.$eval(
      actionSelector(ACTION.clearFileCopies),
      (button, row, description) => button.closest(row)?.querySelector(description)?.textContent ?? "",
      SELECTOR.option,
      SELECTOR.optionDescription,
    );
  await waitForElement(options, `${ACTION_SELECTOR.clearFileCopies}:not(:disabled)`);
  const counted = await usage();
  check("the settings page counts the stored copies", counted === "1 file is stored, 1 KB.", counted);
  await clickAction(options, ACTION.clearFileCopies);
  await waitUntil(
    options,
    (button, row, description) =>
      document.querySelector(button)?.closest(row)?.querySelector(description)?.textContent === "No copies are stored.",
    ACTION_SELECTOR.clearFileCopies,
    SELECTOR.option,
    SELECTOR.optionDescription,
  );
  const cleared = await usage();
  check(
    "Clear copies deletes them all",
    cleared === "No copies are stored." && Object.keys(await storedCopies(page)).length === 0,
    cleared,
  );
  await clickAction(options, choiceAction(CHOICE_ROW.keepFileCopies, "off"));
  await waitForStored(options, "settings", { keepFileCopies: false });
  const setting = await options.evaluate(async () => {
    const stored = (await chrome.storage.local.get("settings"))["settings"] as { keepFileCopies?: unknown } | undefined;
    return stored?.keepFileCopies;
  });
  check("copies can be switched off", setting === false, String(setting));
  await options.close();
}

/**
 * Reads the text of each stored copy, the way the workspace stores them.
 *
 * @remarks
 * IndexedDB runs a transaction that reads after the transactions that write the same store and
 * started before it, so a copy the workspace began to store or delete before is read as it ends.
 *
 * @param page - The workspace.
 * @returns The text of each copy, by the id of its tab.
 */
function storedCopies(page: Page): Promise<Record<string, string>> {
  return page.evaluate(
    () =>
      new Promise<Record<string, string>>((resolve, reject) => {
        const request = indexedDB.open("code-language-beautifier");
        request.addEventListener("error", () => {
          reject(new Error("The database could not be opened"));
        });
        request.addEventListener("success", () => {
          const db = request.result;
          if (!db.objectStoreNames.contains("file-copies")) {
            db.close();
            resolve({});
            return;
          }
          const store = db.transaction("file-copies").objectStore("file-copies");
          const keys = store.getAllKeys();
          const values = store.getAll();
          store.transaction.addEventListener("complete", () => {
            db.close();
            const texts = values.result.map((value) => (value as { text: string }).text);
            resolve(
              Object.fromEntries(
                keys.result.map((key, index) => [typeof key === "string" ? key : "?", texts[index] ?? ""]),
              ),
            );
          });
        });
      }),
  );
}

/**
 * Reads the text of the tree that is shown.
 *
 * @param page - The workspace.
 * @returns Its text, or an empty string if no tree is shown.
 */
function shownText(page: Page): Promise<string> {
  return page.$eval(SHOWN_TREE, (tree) => tree.textContent).catch(() => "");
}

/**
 * Waits until the tree that is shown holds a text.
 *
 * @param page - The workspace.
 * @param text - The text.
 */
async function waitForText(page: Page, text: string): Promise<void> {
  await waitUntil(
    page,
    (selector, expected) => document.querySelector(selector)?.textContent.includes(expected) === true,
    SHOWN_TREE,
    text,
  );
}

/**
 * Reads the mark of every tab.
 *
 * @param page - The workspace.
 * @returns The marks, `-` for none, joined by commas.
 */
function marks(page: Page): Promise<string> {
  return page.$$eval(SELECTOR.tab, (tabs) => tabs.map((tab) => (tab as HTMLElement).dataset["mark"] ?? "-").join(", "));
}

/**
 * Reads the title of the note over the stored copy that is shown.
 *
 * @param page - The workspace.
 * @returns The title, or an empty string if there is no note.
 */
function noteTitle(page: Page): Promise<string> {
  return page.$eval(`${SHOWN_NOTE} h2`, (title) => title.textContent).catch(() => "");
}
