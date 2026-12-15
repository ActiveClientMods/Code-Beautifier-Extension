/**
 * The manifest, as the browser reads it.
 *
 * @packageDocumentation
 */
import type { Browser } from "puppeteer-core";
import type { BrowserName } from "../../../scripts/browsers.ts";
import { extensionPage, readManifestProblems } from "../../tools/browser.ts";
import type { Report } from "../report.ts";

/** The part of the management API that tells what installing an extension warns about. */
interface Management {
  getPermissionWarningsByManifest(manifest: string): Promise<string[]>;
}

/**
 * Reads the warnings the browser shows when the extension is installed, such as "Read your
 * browsing history".
 *
 * @param browser - The browser with the extension.
 * @returns The warnings.
 */
async function readInstallWarnings(browser: Browser): Promise<string[]> {
  const page = await browser.newPage();
  try {
    await page.goto(extensionPage(browser, "options.html"));
    return await page.evaluate(() => {
      const api = (globalThis as unknown as { chrome: { management: Management } }).chrome.management;
      return api.getPermissionWarningsByManifest(JSON.stringify(chrome.runtime.getManifest()));
    });
  } finally {
    await page.close();
  }
}

/**
 * Checks that installing the extension in Edge or Chrome warns about no permission, and that the
 * browser lists no error or warning for it, as the Errors button of its extensions page would
 * show them. It loads the extension again, so it runs last.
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
  const check = report.checksOf(name);
  const warnings = await readInstallWarnings(browser);
  check("installing the extension warns about no permission", warnings.length === 0, warnings.join(" | "));
  const problems = await readManifestProblems(browser, browserName);
  check("the browser lists no error or warning for the extension", problems.length === 0, problems.join(" | "));
}
