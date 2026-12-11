/**
 * Comparing the files of two tabs.
 *
 * @packageDocumentation
 */
import fs from "node:fs"
import path from "node:path"
import { pathToFileURL } from "node:url"
import type { Browser } from "puppeteer-core"
import { openExtensionPage } from "../../tools/browser.ts"
import { clickAction, SELECTOR, sleep } from "../page.ts"
import { OUT_DIR } from "../paths.ts"
import type { Report } from "../report.ts"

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
  const name = "comparisons"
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
  // Both files are written to the test output, again on every run
  const items = Array.from({ length: 12 }, (_, index) => `  <Item n="${String(index + 1)}">Pen</Item>`)
  const invoice = (id: string, total: string, extra: readonly string[]): string =>
    [
      "<Invoice>",
      `  <ID>${id}</ID>`,
      ...items,
      `  <Total currency="EUR">${total}</Total>`,
      ...extra,
      "</Invoice>",
      "",
    ].join("\n")
  const oldFile = path.join(OUT_DIR, "compare-old.xml")
  const newFile = path.join(OUT_DIR, "compare-new.xml")
  fs.writeFileSync(oldFile, invoice("A-1", "100.00", []))
  fs.writeFileSync(newFile, invoice("A-2", "120.00", ["  <Note>Paid</Note>"]))

  const urlTab = (id: string, file: string): object => ({
    id,
    name: path.basename(file),
    location: { kind: "url", url: pathToFileURL(file).href },
    pinned: false,
  })
  await page.evaluate(
    async (workspace) => {
      await chrome.storage.local.set({ workspace })
    },
    { tabs: [urlTab("a", oldFile), urlTab("b", newFile)], activeId: "a" },
  )
  await page.reload()
  await page.waitForSelector(`${SELECTOR.view}:not([hidden]) ${SELECTOR.tree}`)

  const openMenu = `${SELECTOR.menu}:popover-open`
  const chooseInMenu = (label: string): Promise<boolean> =>
    page.evaluate(
      (selector, label) => {
        const entries = Array.from(document.querySelectorAll<HTMLElement>(`${selector} [role^="menuitem"]`))
        const entry = entries.find((each) => each.textContent === label || each.dataset["action"] === label)
        entry?.click()
        return entry !== undefined
      },
      openMenu,
      label,
    )
  const shown = `${SELECTOR.compare}:not([hidden])`
  const textOf = (selector: string): Promise<string> =>
    page.$eval(`${shown} ${selector}`, (element) => element.textContent).catch(() => "")
  const labels = (): Promise<string> =>
    page.$$eval(
      SELECTOR.tab,
      (tabs, labelSelector) => tabs.map((tab) => tab.querySelector(labelSelector)?.textContent ?? "").join(", "),
      SELECTOR.tabLabel,
    )
  const storedComparison = async (): Promise<Record<string, unknown> | undefined> => {
    await sleep(300)
    return page.evaluate(async () => {
      const workspace = (await chrome.storage.local.get("workspace"))["workspace"] as
        { tabs?: { location?: Record<string, unknown> }[] } | undefined
      return workspace?.tabs?.find((tab) => tab.location?.["kind"] === "compare")?.location
    })
  }

  await page.click(`${SELECTOR.tab}:nth-child(1)`, { button: "right" })
  await page.waitForSelector(openMenu)
  await chooseInMenu("compare-with")
  await sleep(200)
  const offered = await page.$$eval(`${openMenu} [role^="menuitem"]`, (entries) =>
    entries.map((entry) => entry.textContent),
  )
  await chooseInMenu("compare-new.xml")
  await page.waitForSelector(`${shown} ${SELECTOR.diffRow}`)
  check(
    "Compare with offers the other files and opens a tab that compares them",
    offered.join() === "compare-new.xml" &&
      (await labels()) === "compare-old.xml, compare-new.xml, compare-old.xml ↔ compare-new.xml",
    `${offered.join()} · ${await labels()}`,
  )
  const words = await page.$$eval(`${shown} ${SELECTOR.diffWord}`, (marks) => marks.map((mark) => mark.textContent))
  check(
    "the changed lines are side by side, with the changed words marked",
    (await textOf(SELECTOR.changeCounts)) === "+3 −2" && words.join() === "1,2,100,120",
    `${await textOf(SELECTOR.changeCounts)} · ${words.join()}`,
  )
  await sleep(500)
  await page.screenshot({ path: path.join(OUT_DIR, "compare.png") })

  const skipped = await textOf(SELECTOR.diffSkipped)
  await page.click(`${shown} [data-action="show-unchanged"]`)
  await sleep(200)
  check(
    "unchanged lines between the changes are hidden until asked for",
    skipped === "Show 6 unchanged lines" && (await page.$$(`${shown} ${SELECTOR.diffSkipped}`)).length === 0,
    skipped,
  )

  await page.keyboard.press("F7")
  await page.keyboard.press("F7")
  await sleep(200)
  const current = await textOf(`${SELECTOR.currentChange} ${SELECTOR.diffNumber}`)
  check(
    "F7 goes from change to change",
    (await textOf(SELECTOR.changePosition)) === "Change 2 of 2" && current === "15",
    `${await textOf(SELECTOR.changePosition)} · ${current}`,
  )

  await clickAction(page, "compare-inline")
  await sleep(200)
  const signs = await page.$$eval(`${shown} ${SELECTOR.diffRow} ${SELECTOR.diffSign}`, (elements) =>
    elements.map((sign) => sign.textContent).join(""),
  )
  check("Inline lists removed lines before added ones", signs === "−+−++", signs)

  await clickAction(page, "compare-source")
  await sleep(200)
  await clickAction(page, "swap-sides")
  await page.waitForFunction(
    (selector) => document.querySelector(selector)?.textContent === "compare-new.xml ↔ compare-old.xml",
    {},
    `${shown} ${SELECTOR.fileName}`,
  )
  const location = await storedComparison()
  check(
    "the layout, the text and the swapped files are stored",
    location?.["layout"] === "inline" && location["text"] === "source" && location["leftId"] === "b",
    JSON.stringify(location),
  )

  await page.reload()
  await page.waitForSelector(`${shown} ${SELECTOR.diffRow}`)
  const pressed = await page.$$eval(`${shown} [aria-pressed="true"]`, (buttons) =>
    buttons.map((button) => (button as HTMLElement).dataset["action"]).join(),
  )
  check(
    "after a reload the comparison comes back as it was left",
    pressed === "compare-inline,compare-source" &&
      (await textOf(SELECTOR.fileName)) === "compare-new.xml ↔ compare-old.xml",
    `${pressed} · ${await textOf(SELECTOR.fileName)}`,
  )

  await page.click(`${SELECTOR.tab}:nth-child(2) ${SELECTOR.tabClose}`)
  await sleep(300)
  check("closing one of its files closes the comparison", (await labels()) === "compare-old.xml", await labels())

  check("no script errors", errors.length === 0, errors.join(" | "))
  await page.evaluate(async () => {
    await chrome.storage.local.remove("workspace")
  })
  await page.close()
}
