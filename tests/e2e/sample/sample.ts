/**
 * The checks on each sample: it opens in the view, folds, searches, copies and shows its source.
 *
 * @packageDocumentation
 */
import fs from "node:fs";
import path from "node:path";
import type { Browser, Page } from "puppeteer-core";
import type { BrowserName } from "../../../scripts/browsers.ts";
import { decode, type Format } from "../formats.ts";
import { SELECTOR, waitForElement } from "../page.ts";
import { OUT_DIR, SAMPLES_DIR, sampleUrl } from "../paths.ts";
import type { Report } from "../report.ts";
import { checkCopy, checkCopyElement, checkRows } from "./copying.ts";
import { checkFirstLook, takeScreenshots } from "./first-look.ts";
import { checkExpandAll, checkLevels } from "./folding.ts";
import { checkHoverScope } from "./hover.ts";
import { checkLongValues } from "./long-values.ts";
import { emulateColorScheme, type OpenedSample } from "./opened-sample.ts";
import { checkPinnedTagsGoing, checkStickyHeaders } from "./pinned-tags.ts";
import { checkSearch } from "./search.ts";
import { checkSelection } from "./selection.ts";
import { checkSourceAndWrap } from "./source-view.ts";
import { checkSums } from "./sums.ts";

/** What every sample's test needs. */
export interface TestContext {
  /** The browser with the extension. */
  browser: Browser;
  /** Which browser it is. */
  browserName: BrowserName;
  /** How each language is read independently of the extension, by file extension. */
  formats: Readonly<Record<string, Format>>;
  /** Where results go. */
  report: Report;
  /** Whether the browser still supports XSLT. Chrome 158 removed it, Edge 158 still has it. */
  hasXslt: boolean;
}

/**
 * Opens one sample and runs every check on it.
 *
 * @param context - The browser, the reference page and the report.
 * @param file - The file name of the sample.
 */
export async function testSample(
  { browser, browserName, formats, report, hasXslt }: TestContext,
  file: string,
): Promise<void> {
  console.log(file);
  const check = report.checksOf(file);
  const extension = path.extname(file).slice(1).toLowerCase();
  const format = formats[extension];
  if (!format) throw new Error(`No format for ${file}`);
  const raw = decode(fs.readFileSync(path.join(SAMPLES_DIR, file)));
  const base = file.replace(/\.(\w+)$/, "-$1");
  const canEmulateMedia = browserName !== "firefox";
  const isLimitation = !isShownByExtension(file, browserName, hasXslt);

  const page = await browser.newPage();
  await emulateColorScheme(page, "light", canEmulateMedia);
  const errors = collectErrors(page);
  const sample: OpenedSample = {
    page,
    file,
    extension,
    isXml: extension === "xml",
    check,
    format,
    raw,
    expected: await format.describe(raw),
    canEmulateMedia,
    out: (name) => path.join(OUT_DIR, `${base}-${name}`),
  };

  const started = Date.now();
  const isOurs = await open(page, file, isLimitation);
  const openMs = Date.now() - started;
  if (isLimitation || !isOurs) {
    if (isLimitation) check("extension does not run (known browser limitation)", !isOurs);
    else check("view built", false);
    check("no script errors", errors.length === 0, errors.join(" | "));
    await page.screenshot({ path: sample.out("light.png") });
    await page.close();
    return;
  }
  check("view built", true);

  await checkFirstLook(sample, openMs);
  await takeScreenshots(sample);
  await checkExpandAll(sample);
  await checkLongValues(sample);
  await checkLevels(sample);
  await checkHoverScope(sample);
  await checkSelection(sample);
  await checkSums(sample);
  const { expected } = sample;
  if (expected.ok) {
    await checkSearch(sample, expected);
    await checkCopy(sample, expected);
    await checkRows(sample);
    await checkCopyElement(sample);
  }
  if (file === "deep-nesting.xml") await checkStickyHeaders(sample);
  if (file === "invoice-schema.xml") await checkPinnedTagsGoing(sample);
  await checkSourceAndWrap(sample);

  check("no script errors", errors.length === 0, errors.join(" | "));
  await page.close();
}

/**
 * Returns whether the browser runs content scripts on a sample.
 *
 * @remarks
 * Files named `limitation-*.xml` are ones Chromium never runs content scripts on: empty
 * files and an error before the root element. Firefox gives both to the extension as an
 * error report. A file starting with an XSLT `<?xml-stylesheet?>` belongs there too, but only
 * in browsers that still support XSLT, which apply the stylesheet themselves.
 *
 * @param file - The file name of the sample.
 * @param browserName - Which browser it is.
 * @param hasXslt - Whether the browser supports XSLT.
 * @returns Whether the extension is expected to show the file.
 */
function isShownByExtension(file: string, browserName: BrowserName, hasXslt: boolean): boolean {
  if (/^limitation-xslt/i.test(file)) return !hasXslt;
  return browserName === "firefox" || !/^limitation-/i.test(file);
}

/**
 * Collects the script errors of a page, leaving out the ones the browser itself reports about local files.
 *
 * @param page - The page.
 * @returns The errors, which grow as they happen.
 */
function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (message) => {
    const text = message.text();
    if (message.type() === "error" && !/Unsafe attempt to load URL|Failed to load resource/.test(text)) {
      errors.push(text);
    }
  });
  page.on("pageerror", (error) => {
    // Firefox reports a file that is not well-formed as an error of the page
    if (!String(error).includes("XML Parsing Error")) errors.push(String(error));
  });
  return errors;
}

/**
 * Opens a sample and waits for the extension's view.
 *
 * @param page - The page.
 * @param file - The file name of the sample.
 * @param isLimitation - Whether the extension is expected not to run, so waiting stops early.
 * @returns Whether the extension's view was built.
 */
async function open(page: Page, file: string, isLimitation: boolean): Promise<boolean> {
  // Firefox replaces the page of a file with a stylesheet, which ends the navigation without a load
  await page
    .goto(sampleUrl(file), {
      waitUntil: "load",
      timeout: isLimitation ? 5000 : 60_000,
    })
    .catch((error: unknown) => {
      if (!isLimitation) throw error;
    });
  return waitForElement(page, `html${SELECTOR.root} ${SELECTOR.tree}`, isLimitation ? 1500 : 15_000)
    .then(() => true)
    .catch(() => false);
}
