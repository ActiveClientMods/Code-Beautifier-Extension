/**
 * Snapshots of responses in the page of tabs, which are compared and never asked for again.
 *
 * @packageDocumentation
 */
import path from "node:path";
import type { Browser, Page } from "puppeteer-core";
import type { BrowserName } from "../../../scripts/browsers.ts";
import { ACTION } from "../../../src/view/actions.ts";
import { clickExtensionButton } from "../../tools/browser.ts";
import { ResponseServer } from "../../tools/response-server.ts";
import { ACTION_SELECTOR, clickAction, SELECTOR, waitForElement, waitUntil } from "../page.ts";
import { OUT_DIR } from "../paths.ts";
import type { Check, Report } from "../report.ts";
import { chooseInMenu, forgetStored, OPEN_MENU, tabLabels } from "./extension-pages.ts";
import { ResponsePages } from "./responses.ts";

/** The path of a response that differs on every request. */
const STOCK = "/v1/stock";

/**
 * Checks that Open in tabs keeps a response as it was: next to the same response asked for
 * later, compared with it, without a request of its own, and only until the page of tabs closes.
 *
 * @param browser - The browser with the extension.
 * @param browserName - Which browser it is.
 * @param report - Where results go.
 */
export async function testResponseTabs(browser: Browser, browserName: BrowserName, report: Report): Promise<void> {
  const name = "response tabs";
  console.log(name);
  if (browserName === "firefox") {
    console.log("    skipped: Firefox's button can't be clicked over WebDriver BiDi");
    return;
  }
  const check = report.checksOf(name);
  const server = await ResponseServer.start();
  try {
    const pages = new ResponsePages(browser, server);
    const response = await pages.show(`${STOCK}?key=secret`);
    const workspace = await checkOpening(browser, response, check);
    if (!workspace) return;
    workspace.on("pageerror", (error) => pages.errors.push(`workspace: ${String(error)}`));
    await checkSecond(workspace, response, check);
    await checkComparing(workspace, check);
    check("the server is asked only by the response's own tab", server.count(STOCK) === 2, String(server.count(STOCK)));
    await checkRebuilt(workspace, pages, check);
    await checkRefused(workspace, pages, check);
    await workspace.reload();
    await waitForElement(workspace, SELECTOR.workspaceEmpty);
    check("the snapshots are gone once the page of tabs closes", (await tabLabels(workspace)) === "");
    check("no script errors", pages.errors.length === 0, pages.errors.join(" | "));
    await forgetStored(workspace, ["workspace"]);
    await Promise.all([workspace.close(), response.close()]);
  } finally {
    server.close();
  }
}

/**
 * Clicks Open in tabs on a response.
 *
 * @param page - The page of the response.
 */
async function openInTabs(page: Page): Promise<void> {
  await page.bringToFront();
  await page.click(ACTION_SELECTOR.openInTabs);
}

/**
 * Waits until the page of tabs has a number of tabs.
 *
 * @param workspace - The page of tabs.
 * @param count - The number.
 * @returns Whether it has.
 */
function hasTabs(workspace: Page, count: number): Promise<boolean> {
  return waitUntil(
    workspace,
    (selector, expected) => document.querySelectorAll(selector).length === expected,
    SELECTOR.tab,
    count,
  );
}

/**
 * Checks that the page of tabs opens with the response, while the response's own tab stays.
 *
 * @param browser - The browser.
 * @param response - The page of the response.
 * @param check - Records the checks.
 * @returns The page of tabs, or undefined if it didn't open.
 */
async function checkOpening(browser: Browser, response: Page, check: Check): Promise<Page | undefined> {
  const opened = browser
    .waitForTarget((target) => target.url().endsWith("/workspace.html"), { timeout: 5000 })
    .catch(() => undefined);
  await openInTabs(response);
  const workspace = await (await opened)?.page();
  check("Open in tabs opens the page of tabs with a response", workspace != null);
  if (!workspace) return undefined;
  await workspace.bringToFront();
  await waitForElement(workspace, SELECTOR.fileNote);
  const text = await workspace.$eval(SELECTOR.view, (view) => view.textContent);
  check("the tab shows the response as it was sent", text.includes('"left": 9'), text);
  const note = await workspace.$eval(SELECTOR.fileNote, (element) => element.textContent);
  check("a note says that it is a snapshot", note.includes("not requested again") && !note.includes("rebuilt"), note);
  const isSecretShown = await workspace.evaluate(() => document.documentElement.outerHTML.includes("secret"));
  check("the page of tabs doesn't know the query of the address", !isSecretShown);
  check("the response stays open in its own tab", !response.isClosed() && response.url().includes(STOCK));
  return workspace;
}

/**
 * Checks that the response asked for again opens next to the first one, and only once.
 *
 * @param workspace - The page of tabs.
 * @param response - The page of the response.
 * @param check - Records the checks.
 */
async function checkSecond(workspace: Page, response: Page, check: Check): Promise<void> {
  await response.bringToFront();
  await response.reload();
  await clickExtensionButton(response);
  await waitForElement(response, SELECTOR.view);
  await openInTabs(response);
  check("the response asked for again opens in a second tab", await hasTabs(workspace, 2), await tabLabels(workspace));
  const labels = (await tabLabels(workspace)).split(", stock").length;
  check("the tabs are told apart by their time", labels === 2 && (await tabLabels(workspace)).includes("stock · "));
  await openInTabs(response);
  await waitUntil(workspace, () => document.visibilityState === "visible");
  check("the same response opens no third tab", await hasTabs(workspace, 2), await tabLabels(workspace));
}

/**
 * Checks that two snapshots of one address are compared.
 *
 * @param workspace - The page of tabs.
 * @param check - Records the checks.
 */
async function checkComparing(workspace: Page, check: Check): Promise<void> {
  await workspace.bringToFront();
  await workspace.click(`${SELECTOR.tab}:nth-child(1)`, { button: "right" });
  await waitForElement(workspace, OPEN_MENU);
  const canReload = await workspace.$(`${OPEN_MENU} ${ACTION_SELECTOR.reloadTab}`);
  check("a snapshot offers no Reload", canReload === null);
  await chooseInMenu(workspace, ACTION.compareWith);
  await waitForElement(workspace, `${OPEN_MENU} ${ACTION_SELECTOR.compareWithTab}`);
  await chooseInMenu(workspace, ACTION.compareWithTab);
  const isCompared = await waitUntil(
    workspace,
    (selector) => {
      const text = document.querySelector(selector)?.textContent ?? "";
      return text.includes("left") && text.includes("9") && text.includes("8");
    },
    `${SELECTOR.compare}:not([hidden])`,
  );
  await workspace.screenshot({ path: path.join(OUT_DIR, "response-comparison.png") });
  check("two snapshots of one address are compared", isCompared);
}

/**
 * Checks that a snapshot of XML says that its text was rebuilt.
 *
 * @param workspace - The page of tabs.
 * @param pages - Opens the responses.
 * @param check - Records the checks.
 */
async function checkRebuilt(workspace: Page, pages: ResponsePages, check: Check): Promise<void> {
  const page = await pages.show("/v1/order");
  await openInTabs(page);
  const note = `${SELECTOR.view}:not([hidden]) ${SELECTOR.fileNote}`;
  const isRebuilt = await waitUntil(
    workspace,
    (selector) => document.querySelector(selector)?.textContent.includes("rebuilt") === true,
    note,
  );
  await workspace.screenshot({ path: path.join(OUT_DIR, "response-snapshot.png") });
  check("a snapshot of XML says that its text was rebuilt", isRebuilt);
  check("the XML is requested once", pages.server.count("/v1/order") === 1);
  await page.close();
}

/**
 * Checks the responses that open no snapshot: one that is too large says so in its own tab, and
 * broken XML, of which the browser gives only a part, has no button for it.
 *
 * @param workspace - The page of tabs.
 * @param pages - Opens the responses.
 * @param check - Records the checks.
 */
async function checkRefused(workspace: Page, pages: ResponsePages, check: Check): Promise<void> {
  const before = await tabLabels(workspace);
  const huge = await pages.show("/v1/huge");
  await clickAction(huge, ACTION.openInTabs);
  const isTold = await waitUntil(
    huge,
    (selector) => document.querySelector(selector)?.textContent.includes("too large") === true,
    SELECTOR.fileNote,
  );
  check("a response that is too large says so and stays open", isTold);
  check("the page of tabs stays as it is then", (await tabLabels(workspace)) === before, await tabLabels(workspace));
  await huge.close();
  const broken = await pages.show("/v1/broken-order");
  check("broken XML has no button for a snapshot", (await broken.$(ACTION_SELECTOR.openInTabs)) === null);
  await broken.close();
}
