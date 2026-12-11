/**
 * The settings page and what files opened afterwards look like.
 *
 * @packageDocumentation
 */
import path from "node:path"
import { pathToFileURL } from "node:url"
import type { Browser, Page } from "puppeteer-core"
import { CLASS } from "../../../src/view/classes.ts"
import { openExtensionPage } from "../../tools/browser.ts"
import { clickAction, copyToClipboard, countVisible, SELECTOR, sleep } from "../page.ts"
import { OUT_DIR, SAMPLES_DIR } from "../paths.ts"
import type { Report } from "../report.ts"

/**
 * Changes the settings on the settings page and checks that a file opened afterwards uses them,
 * then resets them.
 *
 * @param browser - The browser with the extension.
 * @param report - Where results go.
 */
export async function testSettings(browser: Browser, report: Report): Promise<void> {
  const name = "settings page"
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
  await clickAction(options, "indent-4-spaces")
  await clickAction(options, "open-depth-1")
  await options.$eval(`[data-action="long-value-length"]`, (input) => {
    ;(input as HTMLInputElement).value = "5000"
    input.dispatchEvent(new Event("change"))
  })
  await sleep(300)
  const saved = await options.$eval(SELECTOR.savedNote, (note) => note.textContent)
  check("a change is saved", saved === "Saved", saved)
  await options.screenshot({ path: path.join(OUT_DIR, "settings-page-light.png"), fullPage: true })
  await clickAction(options, "theme-dark")
  await clickAction(options, "wrap-lines-off")
  await clickAction(options, "hide-long-values-on")
  await clickAction(options, "pinned-tags-off")
  await sleep(300)
  const pageScheme = await options.evaluate(() => getComputedStyle(document.documentElement).colorScheme)
  check("the settings page takes the chosen theme at once", pageScheme === "dark", pageScheme)
  await options.screenshot({ path: path.join(OUT_DIR, "settings-page-dark.png"), fullPage: true })
  await options.select(`[data-action="language"]`, "de")
  await sleep(300)
  const german = await options.evaluate(() => ({
    lang: document.documentElement.lang,
    heading: document.querySelector("h1")?.textContent ?? "",
    language: document.querySelector<HTMLSelectElement>(`[data-action="language"]`)?.value ?? "",
  }))
  check(
    "the settings page switches to the chosen language at once",
    german.lang === "de" && german.heading === "Einstellungen" && german.language === "de",
    JSON.stringify(german),
  )

  const open = async (): Promise<Page> => {
    const page = await browser.newPage()
    page.on("pageerror", (error) => errors.push(String(error)))
    await page.goto(pathToFileURL(path.join(SAMPLES_DIR, "json-features.json")).href)
    await page.waitForSelector(SELECTOR.tree)
    return page
  }
  const looks = (page: Page): Promise<{ scheme: string; wraps: boolean; pinned: boolean; hides: boolean }> =>
    page.evaluate(
      (s, noWrap) => ({
        scheme: getComputedStyle(document.documentElement).colorScheme,
        wraps: document.querySelector(s.view)?.classList.contains(noWrap) === false,
        pinned: document.querySelector(s.stickyHeaders) !== null,
        hides: document.querySelector('[data-action="hide-long-values"]')?.getAttribute("aria-pressed") === "true",
      }),
      SELECTOR,
      CLASS.noWrap,
    )
  const shown = (page: Page, text: string): Promise<boolean> =>
    page.evaluate(
      (s, text) =>
        Array.from(document.querySelectorAll<HTMLElement>(`${s.tree} ${s.line}`)).some(
          (line) => line.offsetParent !== null && line.textContent.includes(text),
        ),
      SELECTOR,
      text,
    )

  const changed = await open()
  check(
    "a file opens unfolded to the chosen level",
    (await shown(changed, '"strings"')) && !(await shown(changed, '"plain"')),
  )
  check(
    "Copy uses the chosen indentation",
    (await copyToClipboard(changed)).split("\n")[1]?.startsWith('    "strings"') === true,
  )
  await clickAction(changed, "expand-all")
  check("values up to the chosen length are not shortened", (await countVisible(changed, SELECTOR.more)) === 0)
  const changedLooks = await looks(changed)
  check("a file takes the chosen theme", changedLooks.scheme === "dark", changedLooks.scheme)
  check("lines do not wrap with Wrap long lines off", !changedLooks.wraps)
  check("no tags are pinned with Pinned tags off", !changedLooks.pinned)
  check("long values start hidden with Hide long values on", changedLooks.hides)
  const changedSource = await changed.$eval(`[data-action="view-source"]`, (button) => button.textContent)
  check("a file is shown in the chosen language", changedSource === "Quelltext", changedSource)
  await changed.close()

  await clickAction(options, "reset-settings")
  await sleep(300)
  const reset = await open()
  check(
    "after a reset Copy indents by two spaces again",
    (await copyToClipboard(reset)).split("\n")[1]?.startsWith('  "strings"') === true,
  )
  await clickAction(reset, "expand-all")
  check("after a reset long values are shortened again", (await countVisible(reset, SELECTOR.more)) === 1)
  const resetLooks = await looks(reset)
  check("after a reset the theme follows the system", resetLooks.scheme === "light dark", resetLooks.scheme)
  check("after a reset lines wrap and tags are pinned", resetLooks.wraps && resetLooks.pinned)
  check("after a reset long values show their start", !resetLooks.hides)
  const resetSource = await reset.$eval(`[data-action="view-source"]`, (button) => button.textContent)
  check("after a reset a file is shown in the browser's language", resetSource === "Source", resetSource)
  await reset.close()
  await options.close()
  check("no script errors", errors.length === 0, errors.join(" | "))
}
