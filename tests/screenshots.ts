/**
 * Takes the screenshots of the README and the docs, in light and dark mode.
 *
 * @remarks
 * Each language opens a sample and runs a query, so the shot shows highlighting, folding, a
 * selection with its path in the bottom bar and the counter of the search box. The settings
 * page is shot as it opens. Motion is reduced, so no shot catches an animation halfway. The
 * files go to `docs/images`, named after the shot and the colour scheme, such as
 * `xml-dark.png`.
 *
 * Usage: `node tests/screenshots.ts [--browser edge|chrome]`, or `bun run screenshots`, which
 * builds first.
 *
 * @packageDocumentation
 */
import path from "node:path"
import { pathToFileURL } from "node:url"
import { parseArgs } from "node:util"
import type { Browser, Page } from "puppeteer-core"
import type { BrowserName } from "../scripts/browsers.ts"
import { CLASS } from "../src/view/classes.ts"
import { launch, openExtensionPage } from "./browser.ts"

const ROOT = path.resolve(import.meta.dirname, "..")
const OUT_DIR = path.join(ROOT, "docs", "images")
const VIEWPORT = { width: 1280, height: 800 }
/** How long the view gets to settle after a query, in milliseconds. */
const SETTLE_MS = 600
const SCHEMES = ["light", "dark"] as const

/** A shot of a sample, with the query that selects something in it. */
interface SampleShot {
  /** The start of the file names, such as `xml`. */
  readonly name: string
  /** The sample, a file in `samples`. */
  readonly sample: string
  /** What is typed into the search box. */
  readonly query: string
}

const SAMPLE_SHOTS: readonly SampleShot[] = [
  { name: "xml", sample: "einvoice-xrechnung-ubl-large.xml", query: "//cac:InvoiceLine[cbc:ID='3']" },
  { name: "yaml", sample: "kubernetes-app.yaml", query: "$..containers[?(@.name == 'web')]" },
  { name: "json", sample: "api-response.json", query: "$[?(@.status == 'open')]" },
]

/**
 * Waits a moment.
 *
 * @param ms - How long, in milliseconds.
 * @returns A promise that settles after that time.
 */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/**
 * Switches a page to a colour scheme, with reduced motion.
 *
 * @param page - The page.
 * @param scheme - The colour scheme.
 */
async function useScheme(page: Page, scheme: (typeof SCHEMES)[number]): Promise<void> {
  await page.emulateMediaFeatures([
    { name: "prefers-color-scheme", value: scheme },
    { name: "prefers-reduced-motion", value: "reduce" },
  ])
}

/**
 * Scrolls so that the first line under the pinned opening tags is shown whole, not cut by them.
 *
 * @param page - The page.
 */
async function alignUnderPinnedTags(page: Page): Promise<void> {
  await page.evaluate(
    (pinnedClass, lineClass) => {
      const pinned = document.querySelector(`.${pinnedClass}`)?.getBoundingClientRect()
      if (!pinned || pinned.height === 0) return
      const line = document
        .elementsFromPoint(pinned.left + 200, pinned.bottom + 1)
        .find((element) => element.classList.contains(lineClass))
      if (line) window.scrollBy({ top: line.getBoundingClientRect().bottom - pinned.bottom, behavior: "instant" })
    },
    CLASS.stickyHeaders,
    CLASS.line,
  )
  await sleep(SETTLE_MS)
}

/**
 * Opens a sample, runs its query and shoots it in both colour schemes.
 *
 * @param browser - The browser with the extension.
 * @param shot - The sample and its query.
 */
async function shootSample(browser: Browser, shot: SampleShot): Promise<void> {
  const page = await browser.newPage()
  await useScheme(page, "light")
  await page.goto(pathToFileURL(path.join(ROOT, "samples", shot.sample)).href)
  await page.waitForSelector(`.${CLASS.tree}`)
  await page.click(`.${CLASS.searchInput}`)
  await page.keyboard.type(shot.query)
  await page.keyboard.press("Enter")
  // The pointer rests on the title, so no line is hovered, and the box shows no focus ring
  await page.mouse.move(40, 20)
  await page.evaluate(() => {
    ;(document.activeElement as HTMLElement | null)?.blur()
  })
  await sleep(SETTLE_MS)
  await alignUnderPinnedTags(page)
  for (const scheme of SCHEMES) {
    await useScheme(page, scheme)
    await sleep(SETTLE_MS)
    await page.screenshot({ path: path.join(OUT_DIR, `${shot.name}-${scheme}.png`) })
  }
  await page.close()
}

/**
 * Shoots the settings page in both colour schemes.
 *
 * @param browser - The browser with the extension.
 */
async function shootSettings(browser: Browser): Promise<void> {
  const page = await browser.newPage()
  if (!(await openExtensionPage(page, "options.html"))) throw new Error("The settings page could not be opened")
  await page.waitForSelector(`.${CLASS.option}`)
  for (const scheme of SCHEMES) {
    await useScheme(page, scheme)
    await sleep(SETTLE_MS)
    await page.screenshot({ path: path.join(OUT_DIR, `settings-${scheme}.png`) })
  }
  await page.close()
}

const { values } = parseArgs({ options: { browser: { type: "string", default: "edge" } } })
const browserName = values.browser as Exclude<BrowserName, "firefox">
const browser = await launch(browserName, VIEWPORT)
try {
  for (const shot of SAMPLE_SHOTS) await shootSample(browser, shot)
  await shootSettings(browser)
  console.log(`Screenshots written to ${path.relative(ROOT, OUT_DIR)}`)
} finally {
  await browser.close()
}
