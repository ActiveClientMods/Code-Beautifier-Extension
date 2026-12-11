/**
 * What the tabs do when they don't fit in one row: shrink, scroll or wrap.
 *
 * @packageDocumentation
 */
import path from "node:path"
import { pathToFileURL } from "node:url"
import type { Browser } from "puppeteer-core"
import { openExtensionPage } from "../../tools/browser.ts"
import { clickAction, SELECTOR, sleep } from "../page.ts"
import { OUT_DIR, SAMPLES_DIR } from "../paths.ts"
import type { Report } from "../report.ts"

/** How the row of tabs looks, as `testManyTabs` checks it. */
interface StripLook {
  readonly mode: string
  readonly rows: number
  readonly scrollLeft: number
  readonly overflows: boolean
  readonly frontInView: boolean
  /** The width of the narrowest name of a tab behind, in pixels. */
  readonly narrowestName: number
  /** How many names of tabs behind are cut short. */
  readonly cutNames: number
  readonly toolbarTop: string
  readonly stripHeight: number
}

/**
 * Opens the workspace with more tabs than fit in one row and checks each way of the setting Many
 * tabs, chosen on the settings page while the workspace is open: shrinking with the tab in front
 * in view, the mouse wheel, scrolling and wrapping.
 *
 * @param browser - The browser with the extension.
 * @param report - Collects the results.
 */
export async function testManyTabs(browser: Browser, report: Report): Promise<void> {
  const name = "many tabs"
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
  const options = await browser.newPage()
  if (!(await openExtensionPage(page, "workspace.html")) || !(await openExtensionPage(options, "options.html"))) {
    console.log("    skipped: this browser does not let the test open the workspace")
    await page.close()
    await options.close()
    return
  }
  const url = pathToFileURL(path.join(SAMPLES_DIR, "sample.xml")).href
  const tabs = Array.from({ length: 30 }, (_, index) => ({
    id: `t${String(index)}`,
    name: `order-${String(index + 1)}.xml`,
    location: { kind: "url", url },
    pinned: false,
  }))
  await page.evaluate(
    async (workspace) => {
      await chrome.storage.local.set({ workspace })
    },
    { tabs, activeId: "t27" },
  )
  await page.reload()
  await page.waitForSelector(`${SELECTOR.view}:not([hidden]) ${SELECTOR.tree}`)
  await page.bringToFront()
  const look = (): Promise<StripLook> =>
    page.evaluate((s) => {
      const strip = document.querySelector<HTMLElement>(s.tabStrip)
      const list = document.querySelector<HTMLElement>(s.tabList)
      const toolbar = document.querySelector(`${s.view}:not([hidden]) ${s.toolbar}`)
      const front = document.querySelector(`${s.tab}[aria-selected="true"]`)?.getBoundingClientRect()
      const row = list?.getBoundingClientRect()
      const names = Array.from(
        document.querySelectorAll<HTMLElement>(`${s.tab}:not([aria-selected="true"]) ${s.tabLabel}`),
      )
      return {
        mode: strip?.dataset["manyTabs"] ?? "",
        rows: new Set(
          Array.from(document.querySelectorAll(s.tab), (tab) => Math.round(tab.getBoundingClientRect().top)),
        ).size,
        scrollLeft: list?.scrollLeft ?? 0,
        overflows: list ? list.scrollWidth > list.clientWidth : false,
        frontInView:
          front !== undefined && row !== undefined && front.left >= row.left - 1 && front.right <= row.right + 1,
        narrowestName: Math.min(...names.map((label) => label.getBoundingClientRect().width)),
        cutNames: names.filter((label) => label.scrollWidth > label.clientWidth).length,
        toolbarTop: toolbar ? getComputedStyle(toolbar).top : "",
        stripHeight: strip?.offsetHeight ?? 0,
      }
    }, SELECTOR)
  const choose = async (mode: string): Promise<StripLook> => {
    await clickAction(options, `many-tabs-${mode}`)
    await sleep(400)
    return look()
  }

  const shrunk = await look()
  check(
    "after a restore the tab in front is in view, at the end of a row that scrolls",
    shrunk.overflows && shrunk.scrollLeft > 0 && shrunk.frontInView,
    JSON.stringify(shrunk),
  )
  check("shrunk tabs keep room for a few letters of their names", shrunk.narrowestName >= 30, JSON.stringify(shrunk))
  const middle = await page.$eval(SELECTOR.tabList, (list) => {
    const { x, y, width, height } = list.getBoundingClientRect()
    return { x: x + width / 2, y: y + height / 2 }
  })
  await page.mouse.move(middle.x, middle.y)
  await page.mouse.wheel({ deltaY: -200 })
  await sleep(300)
  const wheeled = await look()
  const pageScroll = await page.evaluate(() => scrollY)
  check(
    "the mouse wheel scrolls the row of tabs sideways, not the page",
    wheeled.scrollLeft < shrunk.scrollLeft && pageScroll === 0,
    `${String(shrunk.scrollLeft)} to ${String(wheeled.scrollLeft)}, page at ${String(pageScroll)}`,
  )

  const scrolled = await choose("scroll")
  check("a way chosen on the settings page is taken at once", scrolled.mode === "scroll", scrolled.mode)
  check(
    "with Scroll the names stay whole, the row scrolls and the tab in front is in view",
    scrolled.cutNames === 0 && scrolled.overflows && scrolled.frontInView,
    JSON.stringify(scrolled),
  )
  const wrapped = await choose("wrap")
  check(
    "with Wrap the tabs go on in more rows, with whole names, and nothing scrolls",
    wrapped.mode === "wrap" && wrapped.rows > 1 && !wrapped.overflows && wrapped.cutNames === 0,
    JSON.stringify(wrapped),
  )
  check(
    "the toolbar of the file stays below every row of tabs",
    wrapped.toolbarTop === `${String(wrapped.stripHeight)}px`,
    `${wrapped.toolbarTop} for a strip ${String(wrapped.stripHeight)}px high`,
  )
  await page.screenshot({ path: path.join(OUT_DIR, "many-tabs-wrap.png") })

  check("no script errors", errors.length === 0, errors.join(" | "))
  await page.evaluate(async () => {
    await chrome.storage.local.set({ workspace: null })
    await chrome.storage.local.remove("settings")
  })
  await options.close()
  await page.close()
}
