/**
 * The manifest, as the browser reads it.
 *
 * @packageDocumentation
 */
import type { Browser } from "puppeteer-core";
import type { BrowserName } from "../../../scripts/browsers.ts";
import { readManifestProblems } from "../../tools/browser.ts";
import type { Report } from "../report.ts";

/**
 * Checks that Edge or Chrome lists no error or warning for the extension, as the Errors button of
 * its extensions page would show them. It loads the extension again, so it runs last.
 *
 * @param browser - The browser with the extension.
 * @param browserName - Which browser it is.
 * @param report - Collects the results.
 */
export async function testManifest(browser: Browser, browserName: BrowserName, report: Report): Promise<void> {
  const name = "manifest";
  console.log(name);
  if (browserName === "firefox") {
    console.log("    skipped: Firefox lists the warnings of an add-on only on its own debugging page");
    return;
  }
  const problems = await readManifestProblems(browser, browserName);
  report.checksOf(name)(
    "the browser lists no error or warning for the extension",
    problems.length === 0,
    problems.join(" | "),
  );
}
