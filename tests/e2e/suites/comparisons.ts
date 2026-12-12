/**
 * Comparing the files of two tabs.
 *
 * @packageDocumentation
 */
import fs from "node:fs";
import path from "node:path";
import type { Browser, Page } from "puppeteer-core";
import { animationsDone, clickAction, SELECTOR, waitForElement, waitForStored, waitUntil } from "../page.ts";
import { OUT_DIR } from "../paths.ts";
import type { Check, Report } from "../report.ts";
import {
  chooseInMenu,
  chooseTextInMenu,
  forgetStored,
  OPEN_MENU,
  openWorkspace,
  restoreWorkspace,
  storedTab,
  tabLabels,
  waitForTabLabels,
} from "./extension-pages.ts";
import { ACTION, actionSelector } from "../../../src/view/actions.ts";

/** The selector of the comparison that is shown. */
const SHOWN = `${SELECTOR.compare}:not([hidden])`;

/**
 * Checks comparing two files: Compare with in a tab's menu opens a tab that shows both side by
 * side with their changed words marked, hides unchanged lines until asked for, goes from change
 * to change with F7, switches to inline and source, swaps the files, comes back after a reload,
 * and closes with either file.
 *
 * @param browser - The browser with the extension.
 * @param report - Collects the results.
 */
export async function testComparisons(browser: Browser, report: Report): Promise<void> {
  const name = "comparisons";
  console.log(name);
  const opened = await openWorkspace(browser);
  if (!opened) return;
  const { page, errors } = opened;
  const check = report.checksOf(name);
  const [oldFile, newFile] = writeInvoices();
  await restoreWorkspace(page, {
    workspace: { tabs: [storedTab("a", oldFile), storedTab("b", newFile)], activeId: "a" },
  });

  await checkOpening(page, check);
  await checkChanges(page, check);
  await checkLayouts(page, check);
  await page.reload();
  await waitForElement(page, `${SHOWN} ${SELECTOR.diffRow}`);
  const pressed = await page.$$eval(`${SHOWN} [aria-pressed="true"]`, (buttons) =>
    buttons.map((button) => (button as HTMLElement).dataset["action"]).join(),
  );
  check(
    "after a reload the comparison comes back as it was left",
    pressed === `${ACTION.compareInline},${ACTION.compareSource}` &&
      (await textOf(page, SELECTOR.fileName)) === "compare-new.xml ↔ compare-old.xml",
    `${pressed} · ${await textOf(page, SELECTOR.fileName)}`,
  );

  await page.click(`${SELECTOR.tab}:nth-child(2) ${SELECTOR.tabClose}`);
  await waitForTabLabels(page, "compare-old.xml");
  check(
    "closing one of its files closes the comparison",
    (await tabLabels(page)) === "compare-old.xml",
    await tabLabels(page),
  );

  check("no script errors", errors.length === 0, errors.join(" | "));
  await forgetStored(page, ["workspace"]);
  await page.close();
}

/**
 * Writes two invoices that differ in a few lines to the test output, again on every run.
 *
 * @returns The paths of the old and the new invoice.
 */
function writeInvoices(): [string, string] {
  const items = Array.from({ length: 12 }, (_, index) => `  <Item n="${String(index + 1)}">Pen</Item>`);
  const invoice = (id: string, total: string, extra: readonly string[]): string =>
    [
      "<Invoice>",
      `  <ID>${id}</ID>`,
      ...items,
      `  <Total currency="EUR">${total}</Total>`,
      ...extra,
      "</Invoice>",
      "",
    ].join("\n");
  const oldFile = path.join(OUT_DIR, "compare-old.xml");
  const newFile = path.join(OUT_DIR, "compare-new.xml");
  fs.writeFileSync(oldFile, invoice("A-1", "100.00", []));
  fs.writeFileSync(newFile, invoice("A-2", "120.00", ["  <Note>Paid</Note>"]));
  return [oldFile, newFile];
}

/**
 * Checks that Compare with offers the other file and opens a tab that shows both side by side.
 *
 * @param page - The workspace.
 * @param check - Records the checks.
 */
async function checkOpening(page: Page, check: Check): Promise<void> {
  await page.click(`${SELECTOR.tab}:nth-child(1)`, { button: "right" });
  await waitForElement(page, OPEN_MENU);
  await chooseInMenu(page, ACTION.compareWith);
  await waitUntil(
    page,
    (menu) =>
      Array.from(document.querySelectorAll(`${menu} [role^="menuitem"]`), (entry) => entry.textContent).includes(
        "compare-new.xml",
      ),
    OPEN_MENU,
  );
  const offered = await page.$$eval(`${OPEN_MENU} [role^="menuitem"]`, (entries) =>
    entries.map((entry) => entry.textContent),
  );
  await chooseTextInMenu(page, "compare-new.xml");
  await waitForElement(page, `${SHOWN} ${SELECTOR.diffRow}`);
  check(
    "Compare with offers the other files and opens a tab that compares them",
    offered.join() === "compare-new.xml" &&
      (await tabLabels(page)) === "compare-old.xml, compare-new.xml, compare-old.xml ↔ compare-new.xml",
    `${offered.join()} · ${await tabLabels(page)}`,
  );
  const words = await page.$$eval(`${SHOWN} ${SELECTOR.diffWord}`, (marks) => marks.map((mark) => mark.textContent));
  check(
    "the changed lines are side by side, with the changed words marked",
    (await textOf(page, SELECTOR.changeCounts)) === "+3 −2" && words.join() === "1,2,100,120",
    `${await textOf(page, SELECTOR.changeCounts)} · ${words.join()}`,
  );
  await animationsDone(page);
  await page.screenshot({ path: path.join(OUT_DIR, "compare.png") });
}

/**
 * Checks showing the unchanged lines, and going from change to change with F7.
 *
 * @param page - The workspace.
 * @param check - Records the checks.
 */
async function checkChanges(page: Page, check: Check): Promise<void> {
  const skipped = await textOf(page, SELECTOR.diffSkipped);
  await page.click(`${SHOWN} ${actionSelector(ACTION.showUnchanged)}`);
  await waitUntil(page, (selector) => document.querySelector(selector) === null, `${SHOWN} ${SELECTOR.diffSkipped}`);
  check(
    "unchanged lines between the changes are hidden until asked for",
    skipped === "Show 6 unchanged lines" && (await page.$$(`${SHOWN} ${SELECTOR.diffSkipped}`)).length === 0,
    skipped,
  );

  await page.keyboard.press("F7");
  await page.keyboard.press("F7");
  await waitUntil(
    page,
    (selector) => document.querySelector(selector)?.textContent === "Change 2 of 2",
    `${SHOWN} ${SELECTOR.changePosition}`,
  );
  const current = await textOf(page, `${SELECTOR.currentChange} ${SELECTOR.diffNumber}`);
  check(
    "F7 goes from change to change",
    (await textOf(page, SELECTOR.changePosition)) === "Change 2 of 2" && current === "15",
    `${await textOf(page, SELECTOR.changePosition)} · ${current}`,
  );
}

/**
 * Checks switching to inline and to source, swapping the files, and that all three are stored.
 *
 * @param page - The workspace.
 * @param check - Records the checks.
 */
async function checkLayouts(page: Page, check: Check): Promise<void> {
  await clickAction(page, ACTION.compareInline);
  await waitUntil(
    page,
    (selector) => Array.from(document.querySelectorAll(selector), (sign) => sign.textContent).join("") === "−+−++",
    `${SHOWN} ${SELECTOR.diffRow} ${SELECTOR.diffSign}`,
  );
  const signs = await page.$$eval(`${SHOWN} ${SELECTOR.diffRow} ${SELECTOR.diffSign}`, (elements) =>
    elements.map((sign) => sign.textContent).join(""),
  );
  check("Inline lists removed lines before added ones", signs === "−+−++", signs);

  await clickAction(page, ACTION.compareSource);
  await waitUntil(
    page,
    (selector) => document.querySelector(selector)?.getAttribute("aria-pressed") === "true",
    `${SHOWN} ${actionSelector(ACTION.compareSource)}`,
  );
  await clickAction(page, ACTION.swapSides);
  await waitUntil(
    page,
    (selector) => document.querySelector(selector)?.textContent === "compare-new.xml ↔ compare-old.xml",
    `${SHOWN} ${SELECTOR.fileName}`,
  );
  // The tab of the comparison is the third
  await waitForStored(page, "workspace", {
    tabs: [{}, {}, { location: { kind: "compare", layout: "inline", text: "source", leftId: "b" } }],
  });
  const location = await page.evaluate(async () => {
    const workspace = (await chrome.storage.local.get("workspace"))["workspace"] as
      { tabs?: { location?: Record<string, unknown> }[] } | undefined;
    return workspace?.tabs?.find((tab) => tab.location?.["kind"] === "compare")?.location;
  });
  check(
    "the layout, the text and the swapped files are stored",
    location?.["layout"] === "inline" && location["text"] === "source" && location["leftId"] === "b",
    JSON.stringify(location),
  );
}

/**
 * Reads the text of a part of the comparison that is shown.
 *
 * @param page - The workspace.
 * @param selector - The part, inside the comparison.
 * @returns Its text, or an empty string if it is not there.
 */
function textOf(page: Page, selector: string): Promise<string> {
  return page.$eval(`${SHOWN} ${selector}`, (element) => element.textContent).catch(() => "");
}
