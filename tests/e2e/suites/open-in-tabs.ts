/**
 * Moving a file from its own browser tab to the page of tabs, by the button or on its own.
 *
 * @packageDocumentation
 */
import type { Browser, Page } from "puppeteer-core"
import { clickAction, SELECTOR, sleep } from "../page.ts"
import { sampleUrl } from "../paths.ts"
import type { Check, Report } from "../report.ts"
import { forgetStored, isFirefox, OPEN_MENU, openPage, tabLabels } from "./extension-pages.ts"

/** Opens samples in browser tabs of their own, and finds the workspace they move to. */
class BrowserTabs {
  readonly #browser: Browser
  readonly #errors: string[]

  /**
   * Starts with no files open.
   *
   * @param browser - The browser with the extension.
   * @param errors - Collects the script errors of every page.
   */
  constructor(browser: Browser, errors: string[]) {
    this.#browser = browser
    this.#errors = errors
  }

  /**
   * Opens a sample in a browser tab of its own.
   *
   * @param file - The file name of the sample.
   * @returns The page, which may have closed already if the file moved to the workspace on its own.
   */
  async open(file: string): Promise<Page> {
    const page = await this.#browser.newPage()
    page.on("pageerror", (error) => this.#errors.push(`${file}: ${String(error)}`))
    // The page may close while it loads, when the file moves to the workspace on its own
    await page.goto(sampleUrl(file)).catch(() => undefined)
    return page
  }

  /**
   * Opens a sample in a browser tab of its own and moves it to the workspace with Open in tabs.
   *
   * @param file - The file name of the sample.
   * @returns The page the file was opened in.
   */
  async moveWithButton(file: string): Promise<Page> {
    const page = await this.open(file)
    await page.waitForSelector(SELECTOR.tree)
    const closed = new Promise((resolve) => page.once("close", resolve))
    await page.click('[data-action="open-in-tabs"]')
    await Promise.race([closed, sleep(5000)])
    return page
  }

  /**
   * Lists the browser tabs that show the workspace.
   *
   * @returns The workspaces.
   */
  async workspaces(): Promise<Page[]> {
    return (await this.#browser.pages()).filter((page) => page.url().endsWith("/workspace.html"))
  }

  /**
   * Waits up to five seconds for a workspace to open, and collects its script errors.
   *
   * @returns The workspace, or undefined if none opened.
   */
  async findWorkspace(): Promise<Page | undefined> {
    for (let tries = 0; tries < 50; tries++) {
      const [found] = await this.workspaces()
      if (found) {
        found.on("pageerror", (error) => this.#errors.push(`workspace: ${String(error)}`))
        return found
      }
      await sleep(100)
    }
    return undefined
  }
}

/**
 * Checks that files move from their own browser tabs to the workspace: with the Open in tabs
 * button, and on their own when the settings say files open in tabs, except for a file the
 * workspace opened in a browser tab of its own.
 *
 * @param browser - The browser.
 * @param report - Collects the outcome of each check.
 */
export async function testOpenInTabs(browser: Browser, report: Report): Promise<void> {
  const name = "open in tabs"
  console.log(name)
  if (await isFirefox(browser)) {
    console.log("    skipped: Firefox does not let the test open the workspace")
    return
  }
  const settings = await openPage(browser, "options.html", "the settings page")
  if (!settings) return
  const { page: options, errors } = settings
  const check = report.checksOf(name)
  await forgetStored(options, ["workspace"])
  const tabs = new BrowserTabs(browser, errors)

  const workspace = await checkButton(tabs, check)
  if (!workspace) {
    await options.close()
    return
  }
  await options.waitForSelector(SELECTOR.option)
  await clickAction(options, "open-files-in-workspace")
  await sleep(300)
  const moved = await tabs.open("api-response.json")
  check(
    "with files opening in tabs, a file moves to the workspace on its own",
    await shownFileIs(workspace, "api-response.json"),
  )
  await sleep(300)
  check("with files opening in tabs, the file's own tab closes", moved.isClosed())
  await checkOwnTab(browser, workspace, check)

  await workspace.close()
  await tabs.open("json-features.json")
  const reopened = await tabs.findWorkspace()
  check(
    "with no workspace open, a file that moves opens one, after the stored tabs",
    reopened !== undefined &&
      (await shownFileIs(reopened, "json-features.json")) &&
      (await tabLabels(reopened)) === "sample.xml, yaml-features.yaml, api-response.json, json-features.json",
    reopened ? await tabLabels(reopened) : "no workspace",
  )

  check("no script errors", errors.length === 0, errors.join(" | "))
  await clickAction(options, "reset-settings")
  await sleep(300)
  await forgetStored(options, ["workspace"])
  await reopened?.close()
  await options.close()
}

/**
 * Checks that Open in tabs moves files to one workspace, and brings a file that is already open to the front.
 *
 * @param tabs - Opens the files.
 * @param check - Records the checks.
 * @returns The workspace, or undefined if none opened.
 */
async function checkButton(tabs: BrowserTabs, check: Check): Promise<Page | undefined> {
  const first = await tabs.moveWithButton("sample.xml")
  check("Open in tabs closes the file's own tab", first.isClosed())
  const workspace = await tabs.findWorkspace()
  if (!workspace) {
    check("Open in tabs opens the workspace", false)
    return undefined
  }
  check("Open in tabs opens the workspace with the file in front", await shownFileIs(workspace, "sample.xml"))
  check(
    "the workspace's views have no Open in tabs button",
    (await workspace.$('[data-action="open-in-tabs"]')) === null,
  )

  await tabs.moveWithButton("yaml-features.yaml")
  check("a second file opens in a new tab in front", await shownFileIs(workspace, "yaml-features.yaml"))
  await tabs.moveWithButton("sample.xml")
  check("a file that is already open brings its tab to the front", await shownFileIs(workspace, "sample.xml"))
  check(
    "a file that is already open gets no second tab",
    (await tabLabels(workspace)) === "sample.xml, yaml-features.yaml",
    await tabLabels(workspace),
  )
  check("only one workspace is open", (await tabs.workspaces()).length === 1)
  return workspace
}

/**
 * Checks that a file the workspace opens in its own browser tab stays there, even with files opening in tabs.
 *
 * @param browser - The browser with the extension.
 * @param workspace - The workspace.
 * @param check - Records the checks.
 */
async function checkOwnTab(browser: Browser, workspace: Page, check: Check): Promise<void> {
  await workspace.click(`${SELECTOR.tab}:first-child`, { button: "right" })
  await workspace.waitForSelector(OPEN_MENU)
  await workspace.click('[data-action="open-in-own-tab"]')
  const standalone = `${sampleUrl("sample.xml")}#standalone`
  const ownTab = await browser
    .waitForTarget((target) => target.url() === standalone, { timeout: 5000 })
    .then(
      (target) => target.page(),
      () => null,
    )
  const stays = ownTab
    ? await ownTab.waitForSelector(SELECTOR.tree, { timeout: 5000 }).then(
        () => true,
        () => false,
      )
    : false
  check("Open in its own browser tab shows the file there, even with files opening in tabs", stays, ownTab?.url())
  check(
    "a file in its own tab offers to move to the workspace",
    (await ownTab?.$('[data-action="open-in-tabs"]')) != null,
  )
  await ownTab?.close()
}

/**
 * Waits up to five seconds until the tab in front shows a file.
 *
 * @param page - The workspace.
 * @param file - The name of the file.
 * @returns Whether it does.
 */
function shownFileIs(page: Page, file: string): Promise<boolean> {
  return page
    .waitForFunction(
      (selector, expected) => document.querySelector(selector)?.textContent === expected,
      { timeout: 5000 },
      `${SELECTOR.view}:not([hidden]) ${SELECTOR.fileName}`,
      file,
    )
    .then(
      () => true,
      () => false,
    )
}
