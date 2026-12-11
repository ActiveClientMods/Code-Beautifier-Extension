/**
 * Moving a file from its own browser tab to the page of tabs, by the button or on its own.
 *
 * @packageDocumentation
 */
import path from "node:path"
import { pathToFileURL } from "node:url"
import type { Browser, Page } from "puppeteer-core"
import { openExtensionPage } from "../../tools/browser.ts"
import { clickAction, SELECTOR, sleep } from "../page.ts"
import { SAMPLES_DIR } from "../paths.ts"
import type { Report } from "../report.ts"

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
  if ((await browser.version()).toLowerCase().startsWith("firefox")) {
    console.log("    skipped: Firefox does not let the test open the workspace")
    return
  }
  const check = (checkName: string, ok: boolean, detail?: string): void => {
    report.check(name, checkName, ok, detail)
  }
  const errors: string[] = []
  const options = await browser.newPage()
  if (!(await openExtensionPage(options, "options.html"))) {
    console.log("    skipped: this browser does not let the test open the settings page")
    await options.close()
    return
  }
  await options.evaluate(async () => {
    await chrome.storage.local.set({ workspace: null })
  })

  const sample = (file: string): string => pathToFileURL(path.join(SAMPLES_DIR, file)).href
  const workspaceTabs = async (): Promise<Page[]> =>
    (await browser.pages()).filter((page) => page.url().endsWith("/workspace.html"))
  const findWorkspace = async (): Promise<Page | undefined> => {
    for (let tries = 0; tries < 50; tries++) {
      const [found] = await workspaceTabs()
      if (found) return found
      await sleep(100)
    }
    return undefined
  }
  const labels = (page: Page): Promise<string> =>
    page.$$eval(SELECTOR.tabLabel, (elements) => elements.map((element) => element.textContent).join(", "))
  const shownFileIs = (page: Page, file: string): Promise<boolean> =>
    page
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
  const openFile = async (file: string): Promise<Page> => {
    const page = await browser.newPage()
    page.on("pageerror", (error) => errors.push(`${file}: ${String(error)}`))
    // The page may close while it loads, when the file moves to the workspace on its own
    await page.goto(sample(file)).catch(() => undefined)
    return page
  }
  const moveWithButton = async (file: string): Promise<Page> => {
    const page = await openFile(file)
    await page.waitForSelector(SELECTOR.tree)
    const closed = new Promise((resolve) => page.once("close", resolve))
    await page.click('[data-action="open-in-tabs"]')
    await Promise.race([closed, sleep(5000)])
    return page
  }

  const first = await moveWithButton("sample.xml")
  check("Open in tabs closes the file's own tab", first.isClosed())
  const workspace = await findWorkspace()
  if (!workspace) {
    check("Open in tabs opens the workspace", false)
    await options.close()
    return
  }
  workspace.on("pageerror", (error) => errors.push(`workspace: ${String(error)}`))
  check("Open in tabs opens the workspace with the file in front", await shownFileIs(workspace, "sample.xml"))
  check(
    "the workspace's views have no Open in tabs button",
    (await workspace.$('[data-action="open-in-tabs"]')) === null,
  )

  await moveWithButton("yaml-features.yaml")
  check("a second file opens in a new tab in front", await shownFileIs(workspace, "yaml-features.yaml"))
  await moveWithButton("sample.xml")
  check("a file that is already open brings its tab to the front", await shownFileIs(workspace, "sample.xml"))
  check(
    "a file that is already open gets no second tab",
    (await labels(workspace)) === "sample.xml, yaml-features.yaml",
    await labels(workspace),
  )
  check("only one workspace is open", (await workspaceTabs()).length === 1)

  await options.waitForSelector(SELECTOR.option)
  await clickAction(options, "open-files-in-workspace")
  await sleep(300)
  const moved = await openFile("api-response.json")
  check(
    "with files opening in tabs, a file moves to the workspace on its own",
    await shownFileIs(workspace, "api-response.json"),
  )
  await sleep(300)
  check("with files opening in tabs, the file's own tab closes", moved.isClosed())

  await workspace.click(`${SELECTOR.tab}:first-child`, { button: "right" })
  await workspace.waitForSelector(`${SELECTOR.menu}:popover-open`)
  await workspace.click('[data-action="open-in-own-tab"]')
  const standalone = `${sample("sample.xml")}#standalone`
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

  await workspace.close()
  await openFile("json-features.json")
  const reopened = await findWorkspace()
  check(
    "with no workspace open, a file that moves opens one, after the stored tabs",
    reopened !== undefined &&
      (await shownFileIs(reopened, "json-features.json")) &&
      (await labels(reopened)) === "sample.xml, yaml-features.yaml, api-response.json, json-features.json",
    reopened ? await labels(reopened) : "no workspace",
  )

  check("no script errors", errors.length === 0, errors.join(" | "))
  await clickAction(options, "reset-settings")
  await sleep(300)
  await options.evaluate(async () => {
    await chrome.storage.local.set({ workspace: null })
  })
  await reopened?.close()
  await options.close()
}
