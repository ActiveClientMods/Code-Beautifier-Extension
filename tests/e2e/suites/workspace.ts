/**
 * The page of tabs: opening, restoring, pinning, renaming and closing tabs.
 *
 * @packageDocumentation
 */
import path from "node:path";
import type { Browser, Page } from "puppeteer-core";
import { openExtensionPage } from "../../tools/browser.ts";
import {
  clickAction,
  countVisible,
  SELECTOR,
  waitForClose,
  waitForElement,
  waitForStored,
  waitUntil,
} from "../page.ts";
import { OUT_DIR, SAMPLES_DIR } from "../paths.ts";
import type { Check, Report } from "../report.ts";
import {
  forgetStored,
  OPEN_MENU,
  openWorkspace,
  reloadWorkspace,
  restoreWorkspace,
  shownFile,
  storedTab,
  tabLabels,
  tabNamed,
  waitForShownFile,
  waitForTabLabels,
} from "./extension-pages.ts";
import { ACTION, actionSelector } from "../../../src/view/actions.ts";

/** What a tab of the workspace shows, as the test reads it. */
interface TabInfo {
  /** The name the tab shows. */
  readonly label: string;
  /** Whether it is the tab in front. */
  readonly selected: boolean;
  /** Whether it is pinned. */
  readonly pinned: boolean;
  /** What it shows about its file beyond its name, such as `loading`, or empty if nothing. */
  readonly mark: string;
}

/**
 * Opens the workspace and checks its tabs: restoring stored tabs, switching, the menu, pinning,
 * renaming, moving and closing, a file that is gone, dropped files and a second workspace.
 *
 * @param browser - The browser with the extension.
 * @param report - Collects the results.
 */
export async function testWorkspace(browser: Browser, report: Report): Promise<void> {
  const name = "workspace";
  console.log(name);
  const opened = await openWorkspace(browser);
  if (!opened) return;
  const { page, errors } = opened;
  const check = report.checksOf(name);

  await waitForElement(page, SELECTOR.workspaceEmpty);
  check("an empty workspace says how to open files", (await countVisible(page, SELECTOR.workspaceEmpty)) === 1);
  await checkRestoring(page, check);
  await checkSwitching(page, check);
  await checkMissingFile(page, check);
  await checkPinningRenamingAndMoving(page, check);
  await checkDropping(page, check);
  await checkStoring(page, check);
  await checkSecondWorkspace(browser, check);

  check("no script errors", errors.length === 0, errors.join(" | "));
  await forgetStored(page, ["workspace"]);
  await page.close();
}

/**
 * Checks that stored tabs come back, and that only the tab in front is read.
 *
 * @param page - The workspace.
 * @param check - Records the checks.
 */
async function checkRestoring(page: Page, check: Check): Promise<void> {
  const sample = (file: string): string => path.join(SAMPLES_DIR, file);
  await restoreWorkspace(page, {
    workspace: {
      tabs: [
        storedTab("a", sample("api-response.json"), true),
        storedTab("b", sample("sample.xml")),
        storedTab("c", sample("yaml-features.yaml")),
        storedTab("d", sample("missing-file.xml")),
      ],
      activeId: "b",
    },
  });
  const restored = await readTabs(page);
  check(
    "the stored tabs come back, pinned first",
    (await tabLabels(page)) === "api-response.json, sample.xml, yaml-features.yaml, missing-file.xml" &&
      restored.map(({ pinned }) => pinned).join() === "true,false,false,false",
    await tabLabels(page),
  );
  check("the stored tab in front shows its file", (await shownFile(page)) === "sample.xml", await shownFile(page));
  check("the page is named after the tab in front", (await page.title()) === "sample.xml", await page.title());
  check("only the tab in front was read", (await page.$$(SELECTOR.view)).length === 1);
  // Chromium gives extension pages a font of its own, which must not reach the lines of a file
  const lineFont = await page.$eval(`${SELECTOR.view}:not([hidden]) ${SELECTOR.line}`, (line) => {
    const { fontFamily, fontSize } = getComputedStyle(line);
    const codeFont = getComputedStyle(document.documentElement).getPropertyValue("--font-code").trim();
    const codeSize = getComputedStyle(document.documentElement).getPropertyValue("--text-md").trim();
    return { ok: fontFamily === codeFont && fontSize === codeSize, font: `${fontSize} ${fontFamily}` };
  });
  check("the lines of the file in front use the code font", lineFont.ok, lineFont.font);
  await page.screenshot({ path: path.join(OUT_DIR, "workspace.png") });
}

/**
 * Checks bringing tabs to the front by a click and by the arrow keys, and that Ctrl+F goes to the tab in front.
 *
 * @param page - The workspace.
 * @param check - Records the checks.
 */
async function checkSwitching(page: Page, check: Check): Promise<void> {
  await page.click(await tabNamed(page, "yaml-features.yaml"));
  await waitForShownFile(page, "yaml-features.yaml");
  check("a click brings a tab to the front", (await shownFile(page)) === "yaml-features.yaml", await shownFile(page));
  check("the other tab's view is kept but hidden", (await countVisible(page, SELECTOR.view)) === 1);
  await page.keyboard.down("Control");
  await page.keyboard.press("f");
  await page.keyboard.up("Control");
  const focusedShown = await page.evaluate(
    (view) => document.activeElement?.closest<HTMLElement>(view)?.hidden === false,
    SELECTOR.view,
  );
  check("Ctrl+F goes to the search box of the tab in front", focusedShown);

  await page.focus(await tabNamed(page, "yaml-features.yaml"));
  await page.keyboard.press("ArrowLeft");
  await waitForShownFile(page, "sample.xml");
  check("the arrow keys go to the next tab", (await shownFile(page)) === "sample.xml", await shownFile(page));
}

/**
 * Checks the tab of a file that is gone, and closing it with Delete.
 *
 * @param page - The workspace.
 * @param check - Records the checks.
 */
async function checkMissingFile(page: Page, check: Check): Promise<void> {
  await page.click(await tabNamed(page, "missing-file.xml"));
  await waitForElement(page, `${SELECTOR.tabMessage}:not([hidden]) h2`);
  const problem = await page.$eval(`${SELECTOR.tabMessage}:not([hidden]) h2`, (title) => title.textContent);
  const missing = (await readTabs(page)).find(({ label }) => label === "missing-file.xml");
  check(
    "a file that is gone says so, and its tab is marked",
    problem === "missing-file.xml can't be read" && missing?.mark === "unreadable",
    `${problem} · ${missing?.mark ?? ""}`,
  );
  await page.focus(await tabNamed(page, "missing-file.xml"));
  await page.keyboard.press("Delete");
  await waitForTabLabels(page, "api-response.json, sample.xml, yaml-features.yaml");
  check(
    "Delete closes the tab and the one to its left comes to the front",
    (await tabLabels(page)) === "api-response.json, sample.xml, yaml-features.yaml" &&
      (await readTabs(page)).find(({ selected }) => selected)?.label === "yaml-features.yaml",
    await tabLabels(page),
  );
}

/**
 * Checks pinning a tab from its menu, renaming it with F2 and moving it with Ctrl+Shift+Left.
 *
 * @param page - The workspace.
 * @param check - Records the checks.
 */
async function checkPinningRenamingAndMoving(page: Page, check: Check): Promise<void> {
  await page.click(await tabNamed(page, "sample.xml"), { button: "right" });
  await waitForElement(page, OPEN_MENU);
  check("a right click opens the tab's menu", (await page.$$(OPEN_MENU)).length === 1);
  await clickAction(page, ACTION.pinTab);
  await waitUntil(
    page,
    (tab, label) =>
      Array.from(
        document.querySelectorAll<HTMLElement>(tab),
        (each) => `${each.querySelector(label)?.textContent ?? ""}${each.dataset["pinned"] === "true" ? "*" : ""}`,
      ).join(", ") === "api-response.json*, sample.xml*, yaml-features.yaml",
    SELECTOR.tab,
    SELECTOR.tabLabel,
  );
  check(
    "Pin moves the tab to the end of the pinned tabs",
    (await readTabs(page)).map(({ label, pinned }) => `${label}${pinned ? "*" : ""}`).join(", ") ===
      "api-response.json*, sample.xml*, yaml-features.yaml",
    await tabLabels(page),
  );

  await page.focus(await tabNamed(page, "sample.xml"));
  await page.keyboard.press("F2");
  await waitForElement(page, SELECTOR.tabRename);
  await page.keyboard.down("Control");
  await page.keyboard.press("a");
  await page.keyboard.up("Control");
  await page.keyboard.type("Order");
  await page.keyboard.press("Enter");
  await waitForTabLabels(page, "api-response.json, Order, yaml-features.yaml");
  check(
    "F2 renames a tab",
    (await tabLabels(page)) === "api-response.json, Order, yaml-features.yaml",
    await tabLabels(page),
  );

  await page.focus(await tabNamed(page, "Order"));
  await page.keyboard.down("Control");
  await page.keyboard.down("Shift");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.up("Shift");
  await page.keyboard.up("Control");
  await waitForTabLabels(page, "Order, api-response.json, yaml-features.yaml");
  check(
    "Ctrl+Shift+Left moves a tab",
    (await tabLabels(page)) === "Order, api-response.json, yaml-features.yaml",
    await tabLabels(page),
  );
}

/**
 * Checks that dropped files open in new tabs, and that files of other types are left out.
 *
 * @param page - The workspace.
 * @param check - Records the checks.
 */
async function checkDropping(page: Page, check: Check): Promise<void> {
  await page.evaluate(() => {
    const data = new DataTransfer();
    data.items.add(new File(['{ "dropped": [1, 2] }'], "dropped.json", { type: "application/json" }));
    data.items.add(new File(["just text"], "notes.txt", { type: "text/plain" }));
    document.body.dispatchEvent(new DragEvent("drop", { dataTransfer: data, bubbles: true, cancelable: true }));
  });
  await waitForShownFile(page, "dropped.json");
  const notice = await page.$eval(SELECTOR.workspaceNotice, (element) => element.textContent);
  check(
    "a dropped file opens in a new tab in front",
    (await shownFile(page)) === "dropped.json",
    await tabLabels(page),
  );
  check("a dropped file of another type is left out, with a notice", notice.includes("notes.txt"), notice);
}

/**
 * Checks closing a tab by its button, what is stored, and that a reload brings the tabs back as they were.
 *
 * @param page - The workspace.
 * @param check - Records the checks.
 */
async function checkStoring(page: Page, check: Check): Promise<void> {
  await page.click(`${await tabNamed(page, "yaml-features.yaml")} ${SELECTOR.tabClose}`);
  await waitForTabLabels(page, "Order, api-response.json, dropped.json");
  // The tabs are stored after each change, a dropped file's tab not at all
  await waitForStored(page, "workspace", { tabs: [{ label: "Order" }, { name: "api-response.json" }] });
  check(
    "the close button closes a tab",
    (await tabLabels(page)) === "Order, api-response.json, dropped.json",
    await tabLabels(page),
  );
  const saved = JSON.stringify(
    await page.evaluate(async () => (await chrome.storage.local.get("workspace"))["workspace"]),
  );
  check(
    "the tabs are stored with their pins and names, without the dropped file",
    saved.includes('"label":"Order"') && !saved.includes("dropped.json") && !saved.includes("yaml-features"),
    saved,
  );

  await page.click(await tabNamed(page, "Order"));
  await waitForStored(page, "workspace", { activeId: "b" });
  await reloadWorkspace(page);
  check(
    "after a reload the tabs come back as they were left",
    (await tabLabels(page)) === "Order, api-response.json" && (await shownFile(page)) === "sample.xml",
    `${await tabLabels(page)} · ${await shownFile(page)}`,
  );
}

/**
 * Checks that a second workspace offers to go to the first one, and closes when it does.
 *
 * @param browser - The browser with the extension.
 * @param check - Records the checks.
 */
async function checkSecondWorkspace(browser: Browser, check: Check): Promise<void> {
  const second = await browser.newPage();
  await openExtensionPage(second, "workspace.html");
  await waitForElement(second, actionSelector(ACTION.goToWorkspace));
  check("a second workspace offers to go to the first", true);
  const closed = waitForClose(second);
  await second.click(actionSelector(ACTION.goToWorkspace));
  check("going there closes the second workspace", await closed);
}

/**
 * Reads what every tab shows.
 *
 * @param page - The workspace.
 * @returns The tabs, in order.
 */
function readTabs(page: Page): Promise<TabInfo[]> {
  return page.$$eval(
    SELECTOR.tab,
    (elements, labelSelector) =>
      elements.map((tab) => ({
        label: tab.querySelector(labelSelector)?.textContent ?? "",
        selected: tab.getAttribute("aria-selected") === "true",
        pinned: (tab as HTMLElement).dataset["pinned"] === "true",
        mark: (tab as HTMLElement).dataset["mark"] ?? "",
      })),
    SELECTOR.tabLabel,
  );
}
