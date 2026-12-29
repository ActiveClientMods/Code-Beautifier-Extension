/**
 * Responses of web servers, which a click on the extension's button shows in the view.
 *
 * @packageDocumentation
 */
import path from "node:path";
import type { Browser, Page } from "puppeteer-core";
import type { BrowserName } from "../../../scripts/browsers.ts";
import { ACTION } from "../../../src/view/actions.ts";
import type { WORKSPACE_STARTED } from "../../../src/shared/messages.ts";
import { clickExtensionButton, openExtensionPage } from "../../tools/browser.ts";
import { EXACT_JSON, INSECURE_HOST, ResponseServer } from "../../tools/response-server.ts";
import {
  ACTION_SELECTOR,
  clickAction,
  SELECTOR,
  switchView,
  waitForElement,
  waitForStored,
  waitUntil,
} from "../page.ts";
import { OUT_DIR } from "../paths.ts";
import type { Check, Report } from "../report.ts";

/** What the page of tabs tells the background script when it has started. */
const STARTED: typeof WORKSPACE_STARTED = { type: "workspace-started" };

/** Responses of each format, with a text the view shows for them. */
const SHOWN = [
  { path: "/v1/missing", what: "an error with JSON", text: "not_found" },
  { path: "/v1/problem", what: "a +json type", text: "Out of credit" },
  { path: "/v1/order", what: "XML", text: "007" },
  { path: "/v1/invoice", what: "XML as text", text: "1.50" },
  { path: "/v1/settings", what: "YAML", text: "retries" },
  { path: "/raw/config.yaml", what: "YAML as plain text with a strict security policy", text: "0808" },
] as const;

/** Pages the extension leaves as they are. */
const LEFT_ALONE = [
  { path: "/form", what: "a web page" },
  { path: "/picture", what: "a picture" },
  { path: "/raw/notes.txt", what: "plain text of another kind" },
] as const;

/** Opens the pages of the test server and clicks the extension's button on them. */
class ResponsePages {
  readonly errors: string[] = [];
  readonly server: ResponseServer;
  readonly #browser: Browser;

  /**
   * Starts with no page open.
   *
   * @param browser - The browser with the extension.
   * @param server - The test server.
   */
  constructor(browser: Browser, server: ResponseServer) {
    this.#browser = browser;
    this.server = server;
  }

  /**
   * Opens a page of the server as the browser shows it.
   *
   * @param path - The path of the page.
   * @param host - The name of the host, if not the usual one.
   * @returns The page.
   */
  async open(path: string, host?: string): Promise<Page> {
    const page = await this.#browser.newPage();
    page.on("pageerror", (error) => this.errors.push(`${path}: ${String(error)}`));
    await page.goto(this.server.url(path, host));
    return page;
  }

  /**
   * Opens a response and shows it in the view with a click on the extension's button.
   *
   * @param path - The path of the response.
   * @param host - The name of the host, if not the usual one.
   * @returns The page.
   */
  async show(path: string, host?: string): Promise<Page> {
    const page = await this.open(path, host);
    await clickExtensionButton(page);
    await waitForElement(page, SELECTOR.view);
    return page;
  }

  /**
   * Clicks the extension's button on a page and waits for the page of tabs to open, which closes again.
   *
   * @param page - The page.
   * @returns Whether it opened.
   */
  async opensWorkspace(page: Page): Promise<boolean> {
    const opened = this.#browser
      .waitForTarget((target) => target.url().endsWith("/workspace.html"), { timeout: 5000 })
      .catch(() => undefined);
    await clickExtensionButton(page);
    const workspace = await (await opened)?.page();
    if (!workspace) return false;
    await waitForElement(workspace, SELECTOR.workspace);
    // Until the background script hears that it has started, a click opens no other one
    await workspace.evaluate((message) => chrome.runtime.sendMessage(message).catch(() => undefined), STARTED);
    await workspace.close();
    return true;
  }
}

/**
 * Checks that a click shows responses of each format exactly as they were sent, asks the server
 * for nothing again, and leaves every other page alone.
 *
 * @param browser - The browser with the extension.
 * @param browserName - Which browser it is.
 * @param report - Where results go.
 */
export async function testResponses(browser: Browser, browserName: BrowserName, report: Report): Promise<void> {
  const name = "responses";
  console.log(name);
  if (browserName === "firefox") {
    console.log("    skipped: Firefox's button can't be clicked over WebDriver BiDi");
    return;
  }
  const check = report.checksOf(name);
  const server = await ResponseServer.start();
  try {
    await browser
      .defaultBrowserContext()
      .setPermission(server.url(""), { permission: { name: "clipboard-read" }, state: "granted" });
    const pages = new ResponsePages(browser, server);
    await checkExactJson(pages, check);
    await checkFormats(pages, check);
    await checkBroken(pages, check);
    await checkForm(pages, check);
    await checkInsecurePages(pages, check);
    await checkOfferedSite(browser, pages, check);
    await checkOthers(pages, check);
    await checkHistory(browser, pages, check);
    check("no script errors", pages.errors.length === 0, pages.errors.join(" | "));
  } finally {
    server.close();
  }
}

/**
 * Clicks Copy and reads the clipboard in a page that may read it.
 *
 * @param page - The page whose text is copied.
 * @param reader - A page that may read the clipboard.
 * @returns The copied text, or an empty text if copying failed.
 */
async function copyFrom(page: Page, reader: Page): Promise<string> {
  await page.bringToFront();
  await page.click(ACTION_SELECTOR.copy);
  const isCopied = await waitUntil(
    page,
    (selector) => document.querySelector<HTMLElement>(selector)?.dataset["feedback"] === "copied",
    ACTION_SELECTOR.copy,
  );
  if (!isCopied) return "";
  await reader.bringToFront();
  return reader.evaluate(() => navigator.clipboard.readText());
}

/**
 * Checks that no value of a JSON response changes, in the view, its source and what Copy gives,
 * and that showing it asks the server for nothing.
 *
 * @param pages - Opens the responses.
 * @param check - Records the checks.
 */
async function checkExactJson(pages: ResponsePages, check: Check): Promise<void> {
  const page = await pages.show("/v1/exact?key=secret");
  await page.screenshot({ path: path.join(OUT_DIR, "response.png") });
  const title = await page.title();
  check("the page is named by the end of its address", title === "exact", title);
  const values = ["12345678901234567890", "1.50", "1e2"];
  const text = await page.$eval(SELECTOR.tree, (tree) => tree.textContent);
  check(
    "numbers show as they were sent",
    values.every((value) => text.includes(value)),
    text,
  );
  const copied = await copyFrom(page, page);
  const isExact = copied.replace(/\s/g, "") === EXACT_JSON;
  check("Copy keeps numbers, repeated keys and their order", isExact, copied);
  await switchView(page, "source");
  const source = await page.$eval(SELECTOR.source, (view) => view.textContent);
  check("the source is what the server sent", source.includes(EXACT_JSON), source);
  const canMove = await page.$(ACTION_SELECTOR.openInTabs);
  check("a response has no button to move it", canMove === null);
  check("showing a response doesn't request it again", pages.server.count("/v1/exact") === 1);
  check("a click on a shown response opens the page of tabs", await pages.opensWorkspace(page));
  await page.close();
}

/**
 * Checks that responses of each format show, by their content type or the end of their address.
 *
 * @param pages - Opens the responses.
 * @param check - Records the checks.
 */
async function checkFormats(pages: ResponsePages, check: Check): Promise<void> {
  for (const { path, what, text } of SHOWN) {
    const page = await pages.show(path);
    const shown = await page.$eval(SELECTOR.tree, (tree) => tree.textContent);
    check(`${what} shows`, shown.includes(text), shown);
    check(`${what} is requested once`, pages.server.count(path) === 1);
    await page.close();
  }
}

/**
 * Checks that broken responses say what is wrong, without a second request.
 *
 * @param pages - Opens the responses.
 * @param check - Records the checks.
 */
async function checkBroken(pages: ResponsePages, check: Check): Promise<void> {
  for (const path of ["/v1/broken", "/v1/broken-order"]) {
    const page = await pages.show(path);
    const message = await page.$eval(SELECTOR.errorMessage, (element) => element.textContent);
    check(`${path} says what is wrong`, message.length > 0);
    check(`${path} is requested once`, pages.server.count(path) === 1);
    await page.close();
  }
}

/**
 * Checks that the answer to a form shows without sending the form again.
 *
 * @param pages - Opens the responses.
 * @param check - Records the checks.
 */
async function checkForm(pages: ResponsePages, check: Check): Promise<void> {
  const page = await pages.open("/form");
  const before = pages.server.count("/v1/exact");
  await Promise.all([page.waitForNavigation(), page.click("button")]);
  await clickExtensionButton(page);
  await waitForElement(page, SELECTOR.view);
  check("the answer to a form shows, and the form is sent once", pages.server.count("/v1/exact") === before + 1);
  await page.close();
}

/**
 * Checks that Copy works on pages from plain `http`, where browsers offer no clipboard to scripts.
 *
 * @param pages - Opens the responses.
 * @param check - Records the checks.
 */
async function checkInsecurePages(pages: ResponsePages, check: Check): Promise<void> {
  const reader = await pages.open("/form");
  for (const { path, text } of [
    { path: "/v1/exact", text: "12345678901234567890" },
    { path: "/v1/order", text: "<id>007</id>" },
  ]) {
    const page = await pages.show(path, INSECURE_HOST);
    check(`${path}: the page counts as insecure`, !(await page.evaluate(() => isSecureContext)));
    const copied = await copyFrom(page, reader);
    check(`${path}: Copy works on plain http`, copied.includes(text), copied);
    await page.close();
  }
  await reader.close();
}

/**
 * Checks that Always format this site opens the settings page with the website filled in, and
 * that the field there says when a text names no website.
 *
 * @param browser - The browser with the extension.
 * @param pages - Opens the responses.
 * @param check - Records the checks.
 */
async function checkOfferedSite(browser: Browser, pages: ResponsePages, check: Check): Promise<void> {
  const page = await pages.show("/v1/order", INSECURE_HOST);
  const opened = browser.waitForTarget((target) => target.url().includes("/options.html?allow="), { timeout: 5000 });
  await page.click(ACTION_SELECTOR.alwaysFormat);
  const options = await (await opened).page();
  await page.close();
  if (!options) return;
  const isFilledIn = await waitUntil(
    options,
    (field, button, host) =>
      document.querySelector<HTMLInputElement>(field)?.value === host && document.activeElement?.matches(button),
    ACTION_SELECTOR.siteToAllow,
    ACTION_SELECTOR.allowSite,
    INSECURE_HOST,
  );
  check("Always format this site offers the website on the settings page", isFilledIn);
  check("the address of the settings page is as usual again", !options.url().includes("?"), options.url());
  await options.$eval(ACTION_SELECTOR.siteToAllow, (field) => {
    (field as HTMLInputElement).value = "no site";
  });
  await clickAction(options, ACTION.allowSite);
  const message = await options.$eval(
    ACTION_SELECTOR.siteToAllow,
    (field) => (field as HTMLInputElement).validationMessage,
  );
  check("a text that names no website is not asked for", message.includes("api.example.com"), message);
  await options.close();
}

/**
 * Checks that a click changes nothing on pages that are no responses, and opens the page of tabs there.
 *
 * @param pages - Opens the pages.
 * @param check - Records the checks.
 */
async function checkOthers(pages: ResponsePages, check: Check): Promise<void> {
  for (const { path, what } of LEFT_ALONE) {
    const page = await pages.open(path);
    const read = (): Promise<string> =>
      page.evaluate(() => {
        const root = document.documentElement;
        return `${root.outerHTML} ${getComputedStyle(root).contentVisibility} ${getComputedStyle(root).colorScheme}`;
      });
    const before = await read();
    check(`a click on ${what} opens the page of tabs`, await pages.opensWorkspace(page));
    check(`${what} stays as it is`, (await read()) === before);
    await page.close();
  }
}

/**
 * Checks that searches in a response are kept under its address without the query, which can hold a key.
 *
 * @param browser - The browser with the extension.
 * @param pages - Opens the responses.
 * @param check - Records the checks.
 */
async function checkHistory(browser: Browser, pages: ResponsePages, check: Check): Promise<void> {
  const options = await browser.newPage();
  await openExtensionPage(options, "options.html");
  const page = await pages.show("/v1/exact?key=secret#top");
  await page.click(SELECTOR.searchInput);
  await page.keyboard.type("true");
  await page.keyboard.press("Enter");
  const address = pages.server.url("/v1/exact");
  const isKept = await waitForStored(options, "searchHistory", { [address]: { searches: [{ text: "true" }] } });
  check("searches are kept under the address without its query", isKept);
  const stored = await options.evaluate(async () => JSON.stringify(await chrome.storage.local.get(null)));
  check("nothing of the query is stored", !stored.includes("secret"), stored);
  await options.evaluate(() => chrome.storage.local.remove("searchHistory"));
  await page.close();
  await options.close();
}
