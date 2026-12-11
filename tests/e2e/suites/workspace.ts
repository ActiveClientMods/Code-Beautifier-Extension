/**
 * The page of tabs: opening, restoring, pinning, renaming and closing tabs.
 *
 * @packageDocumentation
 */
import path from "node:path"
import { pathToFileURL } from "node:url"
import type { Browser } from "puppeteer-core"
import { openExtensionPage } from "../../tools/browser.ts"
import { clickAction, countVisible, SELECTOR, sleep } from "../page.ts"
import { OUT_DIR, SAMPLES_DIR } from "../paths.ts"
import type { Report } from "../report.ts"

/** What a tab of the workspace shows, as the test reads it. */
interface TabInfo {
  readonly label: string
  readonly selected: boolean
  readonly pinned: boolean
  readonly mark: string
}

/**
 * Opens the workspace and checks its tabs: restoring stored tabs, switching, the menu, pinning,
 * renaming, moving and closing, a file that is gone, dropped files and a second workspace.
 *
 * @param browser - The browser with the extension.
 * @param report - Collects the results.
 */
export async function testWorkspace(browser: Browser, report: Report): Promise<void> {
  const name = "workspace"
  console.log(name)
  if ((await browser.version()).toLowerCase().startsWith("firefox")) {
    console.log("    skipped: Firefox does not let the workspace read files by their address")
    return
  }
  const check = (checkName: string, ok: boolean, detail?: string): void => {
    report.check(name, checkName, ok, detail)
  }
  const errors: string[] = []
  const page = await browser.newPage()
  page.on("pageerror", (error) => errors.push(String(error)))
  if (!(await openExtensionPage(page, "workspace.html"))) {
    console.log("    skipped: this browser does not let the test open the workspace")
    await page.close()
    return
  }
  await page.waitForSelector(SELECTOR.workspaceEmpty)
  check("an empty workspace says how to open files", (await countVisible(page, SELECTOR.workspaceEmpty)) === 1)

  const tabs = (): Promise<TabInfo[]> =>
    page.$$eval(
      SELECTOR.tab,
      (elements, labelSelector) =>
        elements.map((tab) => ({
          label: tab.querySelector(labelSelector)?.textContent ?? "",
          selected: tab.getAttribute("aria-selected") === "true",
          pinned: (tab as HTMLElement).dataset["pinned"] === "true",
          mark: (tab as HTMLElement).dataset["mark"] ?? "",
        })),
      SELECTOR.tabLabel,
    )
  const labels = async (): Promise<string> => (await tabs()).map(({ label }) => label).join(", ")
  const shownFile = (): Promise<string> =>
    page.$eval(`${SELECTOR.view}:not([hidden]) ${SELECTOR.fileName}`, (element) => element.textContent).catch(() => "")
  const stored = (): Promise<unknown> =>
    page.evaluate(async () => (await chrome.storage.local.get("workspace"))["workspace"])
  const tabElement = async (label: string): Promise<string> => {
    const index = (await tabs()).findIndex((tab) => tab.label === label)
    return `${SELECTOR.tab}:nth-child(${String(index + 1)})`
  }
  const sample = (file: string): string => pathToFileURL(path.join(SAMPLES_DIR, file)).href
  const urlTab = (id: string, file: string, pinned = false): object => ({
    id,
    name: file,
    location: { kind: "url", url: sample(file) },
    pinned,
  })

  await page.evaluate(
    async (workspace) => {
      await chrome.storage.local.set({ workspace })
    },
    {
      tabs: [
        urlTab("a", "api-response.json", true),
        urlTab("b", "sample.xml"),
        urlTab("c", "yaml-features.yaml"),
        urlTab("d", "missing-file.xml"),
      ],
      activeId: "b",
    },
  )
  await page.reload()
  await page.waitForSelector(`${SELECTOR.view}:not([hidden]) ${SELECTOR.tree}`)
  const restored = await tabs()
  check(
    "the stored tabs come back, pinned first",
    (await labels()) === "api-response.json, sample.xml, yaml-features.yaml, missing-file.xml" &&
      restored.map(({ pinned }) => pinned).join() === "true,false,false,false",
    await labels(),
  )
  check("the stored tab in front shows its file", (await shownFile()) === "sample.xml", await shownFile())
  check("the page is named after the tab in front", (await page.title()) === "sample.xml", await page.title())
  check("only the tab in front was read", (await page.$$(SELECTOR.view)).length === 1)
  // Chromium gives extension pages a font of its own, which must not reach the lines of a file
  const lineFont = await page.$eval(`${SELECTOR.view}:not([hidden]) ${SELECTOR.line}`, (line) => {
    const { fontFamily, fontSize } = getComputedStyle(line)
    const codeFont = getComputedStyle(document.documentElement).getPropertyValue("--font-code").trim()
    const codeSize = getComputedStyle(document.documentElement).getPropertyValue("--text-md").trim()
    return { ok: fontFamily === codeFont && fontSize === codeSize, font: `${fontSize} ${fontFamily}` }
  })
  check("the lines of the file in front use the code font", lineFont.ok, lineFont.font)
  await page.screenshot({ path: path.join(OUT_DIR, "workspace.png") })

  const shownFileIs = (file: string): Promise<unknown> =>
    page.waitForFunction(
      (selector, expected) => document.querySelector(selector)?.textContent === expected,
      {},
      `${SELECTOR.view}:not([hidden]) ${SELECTOR.fileName}`,
      file,
    )
  await page.click(await tabElement("yaml-features.yaml"))
  await shownFileIs("yaml-features.yaml")
  check("a click brings a tab to the front", (await shownFile()) === "yaml-features.yaml", await shownFile())
  check("the other tab's view is kept but hidden", (await countVisible(page, SELECTOR.view)) === 1)
  await page.keyboard.down("Control")
  await page.keyboard.press("f")
  await page.keyboard.up("Control")
  const focusedShown = await page.evaluate(
    (view) => document.activeElement?.closest<HTMLElement>(view)?.hidden === false,
    SELECTOR.view,
  )
  check("Ctrl+F goes to the search box of the tab in front", focusedShown)

  await page.focus(await tabElement("yaml-features.yaml"))
  await page.keyboard.press("ArrowLeft")
  await sleep(200)
  check("the arrow keys go to the next tab", (await shownFile()) === "sample.xml", await shownFile())

  await page.click(await tabElement("missing-file.xml"))
  await page.waitForSelector(`${SELECTOR.tabMessage}:not([hidden]) h2`)
  const problem = await page.$eval(`${SELECTOR.tabMessage}:not([hidden]) h2`, (title) => title.textContent)
  const missing = (await tabs()).find(({ label }) => label === "missing-file.xml")
  check(
    "a file that is gone says so, and its tab is marked",
    problem === "missing-file.xml can't be read" && missing?.mark === "unreadable",
    `${problem} · ${missing?.mark ?? ""}`,
  )
  await page.focus(await tabElement("missing-file.xml"))
  await page.keyboard.press("Delete")
  await sleep(300)
  check(
    "Delete closes the tab and the one to its left comes to the front",
    (await labels()) === "api-response.json, sample.xml, yaml-features.yaml" &&
      (await tabs()).find(({ selected }) => selected)?.label === "yaml-features.yaml",
    await labels(),
  )

  await page.click(await tabElement("sample.xml"), { button: "right" })
  await page.waitForSelector(`${SELECTOR.menu}:popover-open`)
  check("a right click opens the tab's menu", (await page.$$(`${SELECTOR.menu}:popover-open`)).length === 1)
  await clickAction(page, "pin-tab")
  await sleep(200)
  check(
    "Pin moves the tab to the end of the pinned tabs",
    (await tabs()).map(({ label, pinned }) => `${label}${pinned ? "*" : ""}`).join(", ") ===
      "api-response.json*, sample.xml*, yaml-features.yaml",
    await labels(),
  )

  await page.focus(await tabElement("sample.xml"))
  await page.keyboard.press("F2")
  await page.waitForSelector(SELECTOR.tabRename)
  await page.keyboard.down("Control")
  await page.keyboard.press("a")
  await page.keyboard.up("Control")
  await page.keyboard.type("Order")
  await page.keyboard.press("Enter")
  await sleep(200)
  check("F2 renames a tab", (await labels()) === "api-response.json, Order, yaml-features.yaml", await labels())

  await page.focus(await tabElement("Order"))
  await page.keyboard.down("Control")
  await page.keyboard.down("Shift")
  await page.keyboard.press("ArrowLeft")
  await page.keyboard.up("Shift")
  await page.keyboard.up("Control")
  await sleep(200)
  check(
    "Ctrl+Shift+Left moves a tab",
    (await labels()) === "Order, api-response.json, yaml-features.yaml",
    await labels(),
  )

  await page.evaluate(() => {
    const data = new DataTransfer()
    data.items.add(new File(['{ "dropped": [1, 2] }'], "dropped.json", { type: "application/json" }))
    data.items.add(new File(["just text"], "notes.txt", { type: "text/plain" }))
    document.body.dispatchEvent(new DragEvent("drop", { dataTransfer: data, bubbles: true, cancelable: true }))
  })
  await shownFileIs("dropped.json")
  const notice = await page.$eval(SELECTOR.workspaceNotice, (element) => element.textContent)
  check("a dropped file opens in a new tab in front", (await shownFile()) === "dropped.json", await labels())
  check("a dropped file of another type is left out, with a notice", notice.includes("notes.txt"), notice)

  await page.click(`${await tabElement("yaml-features.yaml")} ${SELECTOR.tabClose}`)
  await sleep(200)
  check("the close button closes a tab", (await labels()) === "Order, api-response.json, dropped.json", await labels())
  const saved = JSON.stringify(await stored())
  check(
    "the tabs are stored with their pins and names, without the dropped file",
    saved.includes('"label":"Order"') && !saved.includes("dropped.json") && !saved.includes("yaml-features"),
    saved,
  )

  await page.click(await tabElement("Order"))
  await page.reload()
  await page.waitForSelector(`${SELECTOR.view}:not([hidden]) ${SELECTOR.tree}`)
  check(
    "after a reload the tabs come back as they were left",
    (await labels()) === "Order, api-response.json" && (await shownFile()) === "sample.xml",
    `${await labels()} · ${await shownFile()}`,
  )

  const second = await browser.newPage()
  await openExtensionPage(second, "workspace.html")
  await second.waitForSelector('[data-action="go-to-workspace"]')
  check("a second workspace offers to go to the first", true)
  const pagesBefore = (await browser.pages()).length
  await second.click('[data-action="go-to-workspace"]')
  await sleep(800)
  check("going there closes the second workspace", (await browser.pages()).length === pagesBefore - 1)

  check("no script errors", errors.length === 0, errors.join(" | "))
  await page.evaluate(async () => {
    await chrome.storage.local.set({ workspace: null })
  })
  await page.close()
}
