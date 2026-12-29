/**
 * Websites the user allowed, where responses are formatted without a click.
 *
 * @packageDocumentation
 */
import path from "node:path";
import type { Browser, Page } from "puppeteer-core";
import type { BrowserName } from "../../../scripts/browsers.ts";
import { closeBrowser, launch } from "../../tools/browser.ts";
import { INSECURE_HOST, ResponseServer } from "../../tools/response-server.ts";
import { ACTION_SELECTOR, SELECTOR, waitForElement } from "../page.ts";
import { OUT_DIR } from "../paths.ts";
import type { Check, Report } from "../report.ts";
import { openPage } from "./extension-pages.ts";

/** Responses of each format, with a text the view shows for them. */
const FORMATTED = [
  { path: "/v1/exact", text: "12345678901234567890" },
  { path: "/v1/missing", text: "not_found" },
  { path: "/v1/order", text: "007" },
  { path: "/v1/settings", text: "retries" },
  { path: "/raw/config.yaml", text: "0808" },
] as const;

/** Pages that stay as the browser shows them, also on an allowed website. */
const LEFT_ALONE = [
  { path: "/form", what: "a web page" },
  { path: "/picture", what: "a picture" },
  { path: "/raw/notes.txt", what: "plain text of another kind" },
  { path: "/v1/styled", what: "XML with a stylesheet of its own" },
  { path: "/v1/page", what: "a web page sent as XML" },
] as const;

/**
 * Checks that responses of an allowed website are formatted as they open, with one request
 * each, and that other pages and other websites stay as they are. It starts a browser of its
 * own, where the website is allowed already.
 *
 * @param browserName - Which browser to start.
 * @param report - Where results go.
 */
export async function testAllowedSites(browserName: BrowserName, report: Report): Promise<void> {
  const name = "allowed sites";
  console.log(name);
  const check = report.checksOf(name);
  const server = await ResponseServer.start();
  const browser = await launch(browserName, undefined, ["*://127.0.0.1/*"]);
  try {
    await checkFormatted(browser, server, check);
    await checkLeftAlone(browser, server, check);
    await checkSettings(browser, check);
  } finally {
    await closeBrowser(browser);
    server.close();
  }
}

/**
 * Checks that responses are formatted without a click.
 *
 * @param browser - The browser.
 * @param server - The test server.
 * @param check - Records the checks.
 */
async function checkFormatted(browser: Browser, server: ResponseServer, check: Check): Promise<void> {
  for (const { path, text } of FORMATTED) {
    const page = await openResponse(browser, server.url(path));
    const isShown = await waitForElement(page, SELECTOR.view, 5000).then(
      () => true,
      () => false,
    );
    const shown = isShown ? await page.$eval(SELECTOR.tree, (tree) => tree.textContent) : "";
    check(`${path} is formatted as it opens`, shown.includes(text), shown);
    check(`${path} is requested once`, server.count(path) === 1);
    check(`${path} has no button to allow its website`, (await page.$(ACTION_SELECTOR.alwaysFormat)) === null);
    await page.close();
  }
}

/**
 * Checks that nothing changes on pages that are no responses, and on websites that are not allowed.
 *
 * @param browser - The browser.
 * @param server - The test server.
 * @param check - Records the checks.
 */
async function checkLeftAlone(browser: Browser, server: ResponseServer, check: Check): Promise<void> {
  const addresses = LEFT_ALONE.map(({ path, what }) => ({ url: server.url(path), what }));
  const pages = [{ url: server.url("/v1/exact", INSECURE_HOST), what: "a website that is not allowed" }, ...addresses];
  const opened = [];
  for (const { url, what } of pages) opened.push({ page: await openResponse(browser, url), what });
  // A response opened after them shows that the extension had its time for them as well
  const last = await openResponse(browser, server.url("/v1/exact"));
  await waitForElement(last, SELECTOR.view);
  await last.close();
  for (const { page, what } of opened) {
    const traces = await page.evaluate(() => {
      const root = document.documentElement;
      const hasMark = root.matches(".xb-root, [data-xb-failed]") || "xbSiteAllowed" in globalThis;
      return hasMark || getComputedStyle(root).contentVisibility !== "visible";
    });
    check(`${what} stays as it is`, !traces);
    await page.close();
  }
}

/**
 * Checks that the settings page lists the allowed website.
 *
 * @param browser - The browser.
 * @param check - Records the checks.
 */
async function checkSettings(browser: Browser, check: Check): Promise<void> {
  const opened = await openPage(browser, "options.html", "the settings page");
  if (!opened) return;
  const { page, errors } = opened;
  await waitForElement(page, SELECTOR.site);
  const sites = await page.$$eval(SELECTOR.site, (entries) => entries.map((entry) => entry.textContent));
  check("the settings page lists the allowed website", sites.join() === "127.0.0.1", sites.join());
  await page.$eval(SELECTOR.websites, (group) => {
    group.scrollIntoView({ block: "center", behavior: "instant" });
  });
  await page.screenshot({ path: path.join(OUT_DIR, "settings-websites.png") });
  check("no script errors", errors.length === 0, errors.join(" | "));
  await page.close();
}

/**
 * Opens an address in a browser tab of its own.
 *
 * @param browser - The browser.
 * @param url - The address.
 * @returns The page.
 */
async function openResponse(browser: Browser, url: string): Promise<Page> {
  const page = await browser.newPage();
  await page.goto(url);
  return page;
}
