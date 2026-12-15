/**
 * Moving a file from its own browser tab to the page of tabs, by the button or on its own.
 *
 * @packageDocumentation
 */
import { type Browser, type Page, TargetType } from "puppeteer-core";
import { clickAction, SELECTOR, waitForClose, waitForElement, waitForStored } from "../page.ts";
import { sampleUrl } from "../paths.ts";
import type { Check, Report } from "../report.ts";
import {
  forgetStored,
  isFirefox,
  OPEN_MENU,
  openPage,
  tabLabels,
  waitForShownFile,
  waitForTabLabels,
} from "./extension-pages.ts";
import { ACTION, actionSelector, CHOICE_ROW, choiceAction } from "../../../src/view/actions.ts";

/** Opens samples in browser tabs of their own, and finds the workspace they move to. */
class BrowserTabs {
  readonly #browser: Browser;
  readonly #errors: string[];

  /**
   * Starts with no files open.
   *
   * @param browser - The browser with the extension.
   * @param errors - Collects the script errors of every page.
   */
  constructor(browser: Browser, errors: string[]) {
    this.#browser = browser;
    this.#errors = errors;
  }

  /**
   * Opens a sample in a browser tab of its own.
   *
   * @param file - The file name of the sample.
   * @returns The page, which may have closed already if the file moved to the workspace on its own.
   */
  async open(file: string): Promise<Page> {
    const page = await this.#browser.newPage();
    page.on("pageerror", (error) => this.#errors.push(`${file}: ${String(error)}`));
    // The page may close while it loads, when the file moves to the workspace on its own
    await page.goto(sampleUrl(file)).catch(() => undefined);
    return page;
  }

  /**
   * Opens a sample in a browser tab of its own and moves it to the workspace with Open in tabs.
   *
   * @param file - The file name of the sample.
   * @param closes - Whether the file's tab closes, as it does when a workspace is open. Otherwise the workspace opens in it.
   * @returns The page the file was opened in.
   */
  async moveWithButton(file: string, closes = true): Promise<Page> {
    const page = await this.open(file);
    await waitForElement(page, SELECTOR.tree);
    const moved = closes ? waitForClose(page) : this.findWorkspace();
    await page.click(actionSelector(ACTION.openInTabs));
    await moved;
    return page;
  }

  /**
   * Lists the browser tabs that show the workspace.
   *
   * @returns The workspaces.
   */
  async workspaces(): Promise<Page[]> {
    return (await this.#browser.pages()).filter((page) => page.url().endsWith("/workspace.html"));
  }

  /**
   * Waits up to five seconds for a workspace to open, and collects its script errors.
   *
   * @returns The workspace, or undefined if none opened.
   */
  async findWorkspace(): Promise<Page | undefined> {
    const found = await this.#browser
      .waitForTarget((target) => target.url().endsWith("/workspace.html"), { timeout: 5000 })
      .then(
        (target) => target.page(),
        () => null,
      );
    found?.on("pageerror", (error) => this.#errors.push(`workspace: ${String(error)}`));
    return found ?? undefined;
  }
}

/**
 * Checks that files move from their own browser tabs to the workspace: with the Open in tabs
 * button, and on their own when the settings say files open in tabs, except for a file the
 * workspace opened in a browser tab of its own. With no workspace open, the workspace opens in
 * the file's tab, and Back there shows the file again. A file handed to the browser in a new
 * tab, as by the file manager, moves as well, which the background script does as the tab is
 * created.
 *
 * @param browser - The browser.
 * @param report - Collects the outcome of each check.
 */
export async function testOpenInTabs(browser: Browser, report: Report): Promise<void> {
  const name = "open in tabs";
  console.log(name);
  if (await isFirefox(browser)) {
    console.log("    skipped: Firefox does not let the test open the workspace");
    return;
  }
  const settings = await openPage(browser, "options.html", "the settings page");
  if (!settings) return;
  const { page: options, errors } = settings;
  const check = report.checksOf(name);
  await forgetStored(options, ["workspace"]);
  const tabs = new BrowserTabs(browser, errors);

  const workspace = await checkButton(tabs, check);
  if (!workspace) {
    await options.close();
    return;
  }
  await waitForElement(options, SELECTOR.option);
  await clickAction(options, choiceAction(CHOICE_ROW.openFilesIn, "workspace"));
  // A file reads the setting when it opens
  await waitForStored(options, "settings", { openFilesIn: "workspace" });
  const moved = await tabs.open("api-response.json");
  check(
    "with files opening in tabs, a file moves to the workspace on its own",
    await waitForShownFile(workspace, "api-response.json"),
  );
  check("with files opening in tabs, the file's own tab closes", await waitForClose(moved));
  const handedOver = await handOver(options, "github-workflow.yml", 5000);
  check(
    "a file handed to the browser in a new tab, as by the file manager, moves to the workspace",
    await waitForShownFile(workspace, "github-workflow.yml"),
  );
  check("the file's new tab closes", handedOver.closed);
  check(
    "the file opens in the workspace once",
    await waitForTabLabels(workspace, "sample.xml, yaml-features.yaml, api-response.json, github-workflow.yml"),
    await tabLabels(workspace),
  );
  await checkOwnTab(browser, workspace, check);

  await workspace.close();
  const reopened = await Promise.all([tabs.findWorkspace(), tabs.open("json-features.json")]).then(([found]) => found);
  check(
    "with no workspace open, a file that moves opens one, after the stored tabs",
    reopened !== undefined &&
      (await waitForShownFile(reopened, "json-features.json")) &&
      (await tabLabels(reopened)) ===
        "sample.xml, yaml-features.yaml, api-response.json, github-workflow.yml, json-features.json",
    reopened ? await tabLabels(reopened) : "no workspace",
  );
  check(
    "with no workspace open, it opens in the file's own tab",
    (await tabs.workspaces()).length === 1 && !(await browser.pages()).some((page) => page.url().endsWith(".json")),
    (await browser.pages()).map((page) => page.url()).join(", "),
  );
  if (reopened) await checkBack(reopened, check);
  await reopened?.close();
  const handedTo = await checkHandOverToNone(tabs, options, check);

  check("no script errors", errors.length === 0, errors.join(" | "));
  await clickAction(options, ACTION.resetSettings);
  await waitForStored(options, "settings", undefined);
  await forgetStored(options, ["workspace"]);
  await handedTo?.close();
  await options.close();
}

/**
 * Hands a sample to the browser in a new browser tab in front, as the file manager does when a
 * file is opened with the browser, and waits a while for the tab to close.
 *
 * @param page - A page of the extension, which opens the tab.
 * @param file - The file name of the sample.
 * @param wait - How long to wait for the tab to close, in milliseconds.
 * @returns The tab's id, and whether it closed in time.
 */
function handOver(page: Page, file: string, wait: number): Promise<{ tabId: number; closed: boolean }> {
  return page.evaluate(
    async (url, wait) => {
      const removed = new Set<number>();
      const onRemoved = (tabId: number): void => {
        removed.add(tabId);
      };
      chrome.tabs.onRemoved.addListener(onRemoved);
      const tabId = (await chrome.tabs.create({ url, active: true })).id ?? -1;
      for (let waited = 0; waited < wait && !removed.has(tabId); waited += 50) {
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      chrome.tabs.onRemoved.removeListener(onRemoved);
      return { tabId, closed: removed.has(tabId) };
    },
    sampleUrl(file),
    wait,
  );
}

/**
 * Checks that a file handed to the browser in a new tab with no workspace open opens the
 * workspace in that tab, where it stays.
 *
 * @param tabs - Finds the workspace.
 * @param options - A page of the extension, which opens the tab.
 * @param check - Records the checks.
 * @returns The workspace, or undefined if none opened.
 */
async function checkHandOverToNone(tabs: BrowserTabs, options: Page, check: Check): Promise<Page | undefined> {
  const [found, handedOver] = await Promise.all([tabs.findWorkspace(), handOver(options, "kubernetes-app.yaml", 2000)]);
  // A workspace that opened in the tab is gone when the tab closed
  const workspace = handedOver.closed ? undefined : found;
  const workspaceTab = await workspace?.evaluate(async () => (await chrome.tabs.getCurrent())?.id);
  check(
    "with no workspace open, a file handed over in a new tab opens the workspace in that tab, which stays open",
    workspace !== undefined && workspaceTab === handedOver.tabId,
    `closed: ${String(handedOver.closed)}, workspace in tab ${String(workspaceTab)} of ${String(handedOver.tabId)}`,
  );
  if (!workspace) return undefined;
  check(
    "the workspace shows the file after the stored tabs",
    (await waitForShownFile(workspace, "kubernetes-app.yaml")) &&
      (await tabLabels(workspace)) ===
        "sample.xml, yaml-features.yaml, api-response.json, github-workflow.yml, json-features.json, kubernetes-app.yaml",
    await tabLabels(workspace),
  );
  check("only one workspace is open", (await tabs.workspaces()).length === 1);
  return workspace;
}

/**
 * Checks that Open in tabs moves files to one workspace, and brings a file that is already open to the front.
 *
 * @param tabs - Opens the files.
 * @param check - Records the checks.
 * @returns The workspace, or undefined if none opened.
 */
async function checkButton(tabs: BrowserTabs, check: Check): Promise<Page | undefined> {
  const first = await tabs.moveWithButton("sample.xml", false);
  const workspace = await tabs.findWorkspace();
  if (!workspace) {
    check("Open in tabs opens the workspace", false);
    return undefined;
  }
  check(
    "with no workspace open, Open in tabs opens it in the file's own tab",
    !first.isClosed() && first.url().endsWith("/workspace.html"),
    first.isClosed() ? "closed" : first.url(),
  );
  check("Open in tabs opens the workspace with the file in front", await waitForShownFile(workspace, "sample.xml"));
  check(
    "the workspace's views have no Open in tabs button",
    (await workspace.$(actionSelector(ACTION.openInTabs))) === null,
  );

  const second = await tabs.moveWithButton("yaml-features.yaml");
  check("with the workspace open, Open in tabs closes the file's own tab", second.isClosed());
  check("a second file opens in a new tab in front", await waitForShownFile(workspace, "yaml-features.yaml"));
  await tabs.moveWithButton("sample.xml");
  check("a file that is already open brings its tab to the front", await waitForShownFile(workspace, "sample.xml"));
  check(
    "a file that is already open gets no second tab",
    (await tabLabels(workspace)) === "sample.xml, yaml-features.yaml",
    await tabLabels(workspace),
  );
  check("only one workspace is open", (await tabs.workspaces()).length === 1);
  return workspace;
}

/**
 * Opens a page and returns it once it is at an address.
 *
 * @remarks
 * The wait starts before the page is opened, so the page is seen however soon it is created
 * and reaches the address.
 *
 * @param browser - The browser.
 * @param url - The address the page goes to.
 * @param open - Opens the page.
 * @returns The page, or null if no new page came to the address in time.
 */
async function findNewPage(browser: Browser, url: string, open: () => Promise<void>): Promise<Page | null> {
  const before = new Set(browser.targets());
  const [target] = await Promise.all([
    browser
      .waitForTarget((each) => each.type() === TargetType.PAGE && !before.has(each) && each.url() === url, {
        timeout: 5000,
      })
      .catch(() => null),
    open(),
  ]);
  return target ? await target.page() : null;
}

/**
 * Checks that a file the workspace opens in its own browser tab stays there, even with files opening in tabs.
 *
 * @param browser - The browser with the extension.
 * @param workspace - The workspace.
 * @param check - Records the checks.
 */
async function checkOwnTab(browser: Browser, workspace: Page, check: Check): Promise<void> {
  await workspace.click(`${SELECTOR.tab}:first-child`, { button: "right" });
  await waitForElement(workspace, OPEN_MENU);
  const standalone = `${sampleUrl("sample.xml")}#standalone`;
  const ownTab = await findNewPage(browser, standalone, async () => {
    await workspace.click(actionSelector(ACTION.openInOwnTab));
  });
  const hasTree = ownTab
    ? await waitForElement(ownTab, SELECTOR.tree, 5000).then(
        () => true,
        () => false,
      )
    : false;
  check(
    "Open in its own browser tab shows the file there, even with files opening in tabs",
    hasTree,
    ownTab?.url() ?? `no new tab, open: ${(await browser.pages()).map((page) => page.url()).join(", ")}`,
  );
  check(
    "a file in its own tab offers to move to the workspace",
    (await ownTab?.$(actionSelector(ACTION.openInTabs))) != null,
  );
  await ownTab?.close();
}

/**
 * Checks that Back in a workspace that opened in a file's own tab shows the file there, where it stays.
 *
 * @param workspace - The workspace, in the tab that `json-features.json` was opened in.
 * @param check - Records the checks.
 */
async function checkBack(workspace: Page, check: Check): Promise<void> {
  await workspace.goBack().catch(() => null);
  const hasTree = await waitForElement(workspace, SELECTOR.tree, 5000).then(
    () => true,
    () => false,
  );
  check(
    "Back in a workspace that opened in a file's tab shows the file there",
    hasTree && workspace.url().endsWith("/json-features.json"),
    workspace.url(),
  );
}
