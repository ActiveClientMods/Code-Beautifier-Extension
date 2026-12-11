/**
 * The searches each file keeps, and the list that offers them again.
 *
 * @packageDocumentation
 */
import path from "node:path"
import { pathToFileURL } from "node:url"
import type { Browser, Page } from "puppeteer-core"
import { openExtensionPage } from "../../tools/browser.ts"
import { clickAction, SELECTOR, sleep } from "../page.ts"
import { OUT_DIR, SAMPLES_DIR } from "../paths.ts"
import type { Report } from "../report.ts"

/**
 * Runs searches in two files and checks that the empty search box offers them again, that an
 * earlier search runs with its switches, that entries can be removed, and that the settings
 * page clears the history and can turn it off.
 *
 * @param browser - The browser with the extension.
 * @param report - Where results go.
 */
export async function testSearchHistory(browser: Browser, report: Report): Promise<void> {
  const name = "search history"
  console.log(name)
  const check = (checkName: string, ok: boolean, detail?: string): void => {
    report.check(name, checkName, ok, detail)
  }
  const errors: string[] = []
  const options = await browser.newPage()
  options.on("pageerror", (error) => errors.push(String(error)))
  if (!(await openExtensionPage(options, "options.html"))) {
    console.log("    skipped: this browser does not let the test open the settings page")
    await options.close()
    return
  }
  await options.waitForSelector(SELECTOR.option)
  await clickAction(options, "clear-search-history")

  const open = async (file: string): Promise<Page> => {
    const page = await browser.newPage()
    page.on("pageerror", (error) => errors.push(String(error)))
    await page.goto(pathToFileURL(path.join(SAMPLES_DIR, file)).href)
    await page.waitForSelector(SELECTOR.tree)
    await sleep(200)
    return page
  }
  const search = async (page: Page, text: string): Promise<void> => {
    await page.click(SELECTOR.searchInput, { count: 3 })
    await page.keyboard.type(text)
    await page.keyboard.press("Enter")
    await sleep(100)
  }
  const offered = async (page: Page): Promise<{ texts: string[]; heading: string }> => {
    await page.$eval(SELECTOR.searchInput, (input) => {
      ;(input as HTMLInputElement).blur()
      ;(input as HTMLInputElement).value = ""
    })
    await page.click(SELECTOR.searchInput)
    await sleep(100)
    return page.evaluate(
      (s) => ({
        texts: Array.from(
          document.querySelectorAll(`${s.history}:not([hidden]) ${s.historyText}`),
          (e) => e.textContent,
        ),
        heading: document.querySelector(`${s.history}:not([hidden]) ${s.historyHeading}`)?.textContent ?? "",
      }),
      SELECTOR,
    )
  }

  const first = await open("einvoice-ubl-simple.xml")
  await search(first, "Seller")
  await clickAction(first, "search-regex")
  await search(first, "cbc:I[D]")
  await clickAction(first, "search-regex")
  await first.reload()
  await first.waitForSelector(SELECTOR.tree)
  await sleep(200)
  const own = await offered(first)
  check(
    "the empty search box offers the file's searches, newest first",
    own.texts.join() === "cbc:I[D],Seller",
    own.texts.join(),
  )
  await first.screenshot({ path: path.join(OUT_DIR, "search-history.png") })
  await first.keyboard.press("ArrowDown")
  await first.keyboard.press("Enter")
  const rerun = await first.evaluate(
    (s) => ({
      value: document.querySelector<HTMLInputElement>(s.searchInput)?.value ?? "",
      counter: document.querySelector(s.searchCounter)?.textContent ?? "",
      regex: document.querySelector('[data-action="search-regex"]')?.getAttribute("aria-pressed") ?? "",
    }),
    SELECTOR,
  )
  check("Enter runs an earlier search", rerun.value === "cbc:I[D]" && /^1 of \d+$/.test(rerun.counter), rerun.counter)
  check("an earlier search runs with its switches", rerun.regex === "true", rerun.regex)
  await first.close()

  const second = await open("sample.xml")
  const elsewhere = await offered(second)
  check("searches of other files are offered", elsewhere.heading === "Recent in other files", elsewhere.heading)
  check("searches of other files are listed", elsewhere.texts.join() === "cbc:I[D],Seller", elsewhere.texts.join())
  await second.click(`${SELECTOR.historyOption} [data-action="remove-search"]`)
  await sleep(200)
  const removed = await second.$$eval(SELECTOR.historyText, (texts) => texts.map((text) => text.textContent).join())
  check("a search can be removed from the list", removed === "Seller", removed)
  await second.close()

  await openExtensionPage(options, "options.html")
  await options.waitForSelector(SELECTOR.option)
  await sleep(200)
  const stored = await options.$eval(
    '[data-action="clear-search-history"]',
    (button) => button.closest("section")?.textContent ?? "",
  )
  check("the settings page counts the stored searches", stored.includes("1 search in 1 file is stored"), stored)
  await clickAction(options, "clear-search-history")
  await sleep(200)
  const cleared = await open("einvoice-ubl-simple.xml")
  const none = await offered(cleared)
  check("the settings page clears the history", none.texts.length === 0, none.texts.join())
  await cleared.close()

  await clickAction(options, "remember-searches-off")
  await sleep(200)
  const perFileOff = await options.$eval(
    '[data-action="searches-per-file"]',
    (input) => (input as HTMLInputElement).disabled,
  )
  check("the number of searches per file is off while searches are not remembered", perFileOff)
  const off = await open("einvoice-ubl-simple.xml")
  await search(off, "Seller")
  await off.close()
  await openExtensionPage(options, "options.html")
  await options.waitForSelector(SELECTOR.option)
  await sleep(200)
  const notStored = await options.$eval(
    '[data-action="clear-search-history"]',
    (button) => button.closest("section")?.textContent ?? "",
  )
  check("nothing is stored with Remember searches off", notStored.includes("No searches are stored"), notStored)
  await clickAction(options, "reset-settings")
  await sleep(200)
  await options.close()
  check("no script errors", errors.length === 0, errors.join(" | "))
}
