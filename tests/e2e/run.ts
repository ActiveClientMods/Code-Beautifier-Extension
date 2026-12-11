/**
 * End-to-end test of the built extension in a real browser.
 *
 * @remarks
 * Starts Edge (or Chrome or Firefox) headless with `dist/` loaded, switches on "Allow access to file
 * URLs", opens every XML and YAML file in `samples/` and checks:
 *
 * - no script errors
 * - the count of entries and the depth in the toolbar match an independent parse of the file
 * - broken files show an error banner with the right line, and for XML a "reading stopped" marker
 * - folding, Source view, Wrap, selection and breadcrumbs work
 * - search finds matches in folded parts and Copy XPath or Copy path points at the selected entry
 * - Copy and Copy element give text that parses back to the same content (for XML,
 *   whitespace-only differences are ignored, except inside `xml:space="preserve"`)
 *
 * Screenshots (light and dark) and the copied text are written to `tests/out/`.
 *
 * Usage: `node tests/e2e/run.ts [name-filter] [--browser edge|chrome|firefox]`, or `bun run test:e2e`. It runs on
 * Node, not Bun, because installing an extension needs a pipe to the browser that Bun cannot open
 * on Windows. Set `BROWSER_PATH` if
 * the browser is not installed in the default location.
 *
 * @packageDocumentation
 */
import fs from "node:fs"
import { parseArgs } from "node:util"
import { BROWSERS, type BrowserName } from "../../scripts/browsers.ts"
import { launch } from "../tools/browser.ts"
import { createFormats } from "./formats.ts"
import { sleep } from "./page.ts"
import { OUT_DIR, SAMPLES_DIR } from "./paths.ts"
import { Report } from "./report.ts"
import { testSample } from "./sample/sample.ts"
import { testComparisons } from "./suites/comparisons.ts"
import { testCopyText } from "./suites/copy-text.ts"
import { testManyTabs } from "./suites/many-tabs.ts"
import { testOpenInTabs } from "./suites/open-in-tabs.ts"
import { testSearchHistory } from "./suites/search-history.ts"
import { testSettings } from "./suites/settings.ts"
import { testStoredCopies } from "./suites/stored-copies.ts"
import { testTabGroups } from "./suites/tab-groups.ts"
import { testWorkspace } from "./suites/workspace.ts"

const { values: options, positionals } = parseArgs({
  args: process.argv.slice(2),
  options: { browser: { type: "string", default: "edge" } },
  allowPositionals: true,
})
const browserName = options.browser as BrowserName
if (!(browserName in BROWSERS)) {
  console.error(`Unknown browser "${browserName}". Use one of: ${Object.keys(BROWSERS).join(", ")}`)
  process.exit(2)
}
const filter = positionals[0] ?? ""

fs.rmSync(OUT_DIR, { recursive: true, force: true })
fs.mkdirSync(OUT_DIR, { recursive: true })

const report = new Report()
const browser = await launch(browserName)
let passed = false
try {
  const reference = await browser.newPage()
  await reference.goto("about:blank")
  const formats = createFormats(reference)
  const files = fs
    .readdirSync(SAMPLES_DIR)
    .filter((file) => /\.(?:xml|ya?ml|json)$/i.test(file) && file.includes(filter))
    .sort()
  const hasXslt = await reference.evaluate(() => "XSLTProcessor" in globalThis)
  for (const file of files) await testSample({ browser, browserName, formats, report, hasXslt }, file)
  if ("settings page".includes(filter)) await testSettings(browser, report)
  if ("search history".includes(filter)) await testSearchHistory(browser, report)
  if ("copy text".includes(filter)) await testCopyText(browser, report)
  if ("workspace".includes(filter)) await testWorkspace(browser, report)
  if ("many tabs".includes(filter)) await testManyTabs(browser, report)
  if ("tab groups".includes(filter)) await testTabGroups(browser, report)
  if ("stored copies".includes(filter)) await testStoredCopies(browser, report)
  if ("comparisons".includes(filter)) await testComparisons(browser, report)
  if ("open in tabs".includes(filter)) await testOpenInTabs(browser, report)
  passed = report.summarize()
} catch (error) {
  console.error(error)
} finally {
  // browser.close() can hang once the extension's pages were used, so it is not awaited forever.
  await Promise.race([browser.close().catch(() => undefined), sleep(3000)])
  browser.process()?.kill()
}
process.exit(passed ? 0 : 1)
