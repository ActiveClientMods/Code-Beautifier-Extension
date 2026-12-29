/**
 * Starts a browser with the built extension, for the end-to-end test and the profile.
 *
 * @packageDocumentation
 */
import { once } from "node:events";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import puppeteer, { type Browser, type Page } from "puppeteer-core";
import { BROWSERS, type BrowserName, findBrowser } from "../../scripts/browsers.ts";
import { INSECURE_HOST } from "./response-server.ts";
import manifest from "../../src/manifest.json" with { type: "json" };

/** The extension for Edge and Chrome. */
const EXTENSION_DIR = path.resolve(import.meta.dirname, "..", "..", "dist");
/** The extension for Firefox: the same files, with a manifest of its own. */
const FIREFOX_EXTENSION_DIR = path.resolve(import.meta.dirname, "..", "..", "dist-firefox");

/** The address Firefox gives the extension's pages, fixed so the settings page can be found. */
const FIREFOX_EXTENSION_UUID = "6f1c2a4e-9b3d-4c57-8e21-0a5d7f3b9c64";

/** What Chromium's extensions page knows about an extension. */
interface ExtensionInfo {
  /** Whether it may read local files. */
  readonly fileAccess?: { readonly isActive: boolean };
  /** What the browser warned about when it loaded the extension. */
  readonly installWarnings: readonly string[];
  /** The errors in its manifest, which the page lists under Errors in developer mode. */
  readonly manifestErrors: readonly { readonly message: string }[];
}

/** The part of Chromium's private extensions API used on the extensions page. */
interface DeveloperPrivate {
  updateExtensionConfiguration(update: { extensionId: string; fileAccess: boolean }): Promise<void>;
  updateProfileConfiguration(update: { inDeveloperMode: boolean }): Promise<void>;
  reload(id: string, options: { failQuietly: boolean }): Promise<void>;
  getExtensionInfo(id: string, callback: (info: ExtensionInfo) => void): void;
}

/** Where the pages of the extension are, in each browser that {@link launch} started. */
const EXTENSION_ORIGINS = new WeakMap<Browser, string>();
/** The browsers that close when asked to, as Firefox does, so its other processes end with it. */
const CLOSE_WHEN_ASKED = new WeakSet<Browser>();

/**
 * Returns the address of a page of the extension, such as its settings page.
 *
 * @param browser - A browser that {@link launch} started.
 * @param page - The page's file, such as `options.html`.
 * @returns The address.
 * @throws When the browser was not started by {@link launch}.
 */
export function extensionPage(browser: Browser, page: string): string {
  const origin = EXTENSION_ORIGINS.get(browser);
  if (!origin) throw new Error("The browser was not started with the extension");
  return `${origin}/${page}`;
}

/**
 * Opens a page of the extension in a tab.
 *
 * @remarks
 * Firefox loads extension pages in a process of their own, and puppeteer does not see such a
 * navigation end. So it waits for the page itself instead. Newer Firefox versions refuse to
 * open extension pages over WebDriver BiDi at all.
 *
 * @param tab - The tab, in a browser that {@link launch} started.
 * @param file - The page's file, such as `options.html`.
 * @returns Whether the page could be opened.
 */
export async function openExtensionPage(tab: Page, file: string): Promise<boolean> {
  const url = extensionPage(tab.browser(), file);
  if (!url.startsWith("moz-extension:")) {
    await tab.goto(url);
    return true;
  }
  const refused = await tab
    .goto(url, { timeout: 1000 })
    .then(() => false)
    .catch((error: unknown) => String(error).includes("unsupported operation"));
  if (refused) return false;
  await tab.waitForFunction((address) => location.href === address && document.readyState === "complete", {}, url);
  return true;
}

/**
 * Clicks the extension's button in the browser's toolbar while a page is in front.
 *
 * @param page - The page, in Edge or Chrome that {@link launch} started.
 * @throws When the extension is not installed.
 */
export async function clickExtensionButton(page: Page): Promise<void> {
  const browser = page.browser();
  const extension = (await browser.extensions()).get(new URL(extensionPage(browser, "")).host);
  if (!extension) throw new Error("The extension is not installed");
  await page.bringToFront();
  await page.triggerExtensionAction(extension);
}

/**
 * Ends a browser that {@link launch} started and waits until its process has exited, which
 * also removes its profile.
 *
 * @remarks
 * Firefox is asked to close, so the processes of its pages end too and let go of its profile.
 * Chromium's process is stopped instead, as Chromium can leave the request unanswered once
 * the extension's pages were used, and its pages end with it. The test has read everything it
 * needs by then.
 *
 * @param browser - The browser.
 */
export async function closeBrowser(browser: Browser): Promise<void> {
  if (CLOSE_WHEN_ASKED.has(browser)) {
    await browser.close();
    return;
  }
  const child = browser.process();
  if (child === null) return;
  if (child.exitCode !== null || child.signalCode !== null) return;
  const exited = once(child, "exit");
  child.kill();
  await exited;
}

/**
 * Starts the browser with the extension and lets it read local files.
 *
 * @param name - Which browser.
 * @param viewport - The size of the window.
 * @param allowedSites - The patterns of the websites the extension may format responses on from
 *   the start, as no test can answer the question of the browser.
 * @returns The running browser.
 * @throws When file access cannot be switched on.
 */
export async function launch(
  name: BrowserName,
  viewport = { width: 1100, height: 800 },
  allowedSites: readonly string[] = [],
): Promise<Browser> {
  const browser =
    name === "firefox"
      ? await launchFirefox(viewport, allowedSites)
      : await launchChromium(name, viewport, allowedSites);
  console.log(`${await browser.version()} · extension ${extensionPage(browser, "")}\n`);
  return browser;
}

/**
 * Starts Edge or Chrome with the extension and switches on its access to file URLs. It runs
 * in English whatever the system's language, so the view shows the texts the test expects.
 *
 * @param name - Which browser.
 * @param viewport - The size of the window.
 * @param allowedSites - The patterns of the websites that are allowed from the start.
 * @returns The running browser.
 * @throws When file access cannot be switched on.
 */
async function launchChromium(
  name: Exclude<BrowserName, "firefox">,
  viewport: Viewport,
  allowedSites: readonly string[],
): Promise<Browser> {
  const browser = await puppeteer.launch({
    executablePath: findBrowser(name),
    headless: true,
    pipe: true,
    enableExtensions: true,
    defaultViewport: viewport,
    args: ["--lang=en-US", `--host-resolver-rules=MAP ${INSECURE_HOST} 127.0.0.1`],
  });
  const extensionDir = allowedSites.length > 0 ? copyWithSites(allowedSites) : EXTENSION_DIR;
  if (extensionDir !== EXTENSION_DIR) removeAfter(browser, extensionDir);
  const { id: extensionId } = await browser.installExtension(extensionDir);
  EXTENSION_ORIGINS.set(browser, `chrome-extension://${extensionId}`);
  const page = await browser.newPage();
  await page.goto(BROWSERS[name].extensionsPage);
  const fileAccess = await page.evaluate(async (id) => {
    const api = (globalThis as unknown as { chrome: { developerPrivate: DeveloperPrivate } }).chrome.developerPrivate;
    await api.updateExtensionConfiguration({ extensionId: id, fileAccess: true });
    return new Promise<boolean>((resolve) => {
      api.getExtensionInfo(id, (info) => {
        resolve(info.fileAccess?.isActive === true);
      });
    });
  }, extensionId);
  await page.close();
  if (!fileAccess) throw new Error("Could not switch on file access for the extension");
  await browser
    .defaultBrowserContext()
    .setPermission(
      "file://",
      { permission: { name: "clipboard-read" }, state: "granted" },
      { permission: { name: "clipboard-write" }, state: "granted" },
    )
    .catch((error: unknown) => {
      console.log(`(clipboard permission override failed: ${String(error)})`);
    });
  return browser;
}

/**
 * Copies the extension for Edge and Chrome with permission for some websites from the start.
 *
 * @param allowedSites - The patterns of the websites.
 * @returns The folder of the copy.
 */
function copyWithSites(allowedSites: readonly string[]): string {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "xb-extension-"));
  fs.cpSync(EXTENSION_DIR, folder, { recursive: true });
  const file = path.join(folder, "manifest.json");
  const built = JSON.parse(fs.readFileSync(file, "utf8")) as { readonly host_permissions: readonly string[] };
  fs.writeFileSync(file, JSON.stringify({ ...built, host_permissions: [...built.host_permissions, ...allowedSites] }));
  return folder;
}

/**
 * Deletes a temporary folder once the browser that uses it has ended.
 *
 * @param browser - The browser.
 * @param folder - The folder.
 */
function removeAfter(browser: Browser, folder: string): void {
  browser.process()?.once("exit", () => {
    fs.rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  });
}

/**
 * Reads what Edge or Chrome lists under Errors for the extension on its extensions page: the
 * warnings of loading it and the errors in its manifest.
 *
 * @remarks
 * The page collects errors only in developer mode, so it is switched on and the extension is
 * loaded again, which closes its pages. So call it when they are no longer needed.
 *
 * @param browser - A browser that {@link launch} started.
 * @param name - Which browser, Edge or Chrome.
 * @returns The messages, none when the browser reads the manifest without a complaint.
 */
export async function readManifestProblems(browser: Browser, name: Exclude<BrowserName, "firefox">): Promise<string[]> {
  const extensionId = new URL(extensionPage(browser, "")).host;
  const page = await browser.newPage();
  try {
    await page.goto(BROWSERS[name].extensionsPage);
    return await page.evaluate(async (id) => {
      const api = (globalThis as unknown as { chrome: { developerPrivate: DeveloperPrivate } }).chrome.developerPrivate;
      await api.updateProfileConfiguration({ inDeveloperMode: true });
      await api.reload(id, { failQuietly: true });
      const info = await new Promise<ExtensionInfo>((resolve) => {
        api.getExtensionInfo(id, resolve);
      });
      return [...info.installWarnings, ...info.manifestErrors.map((error) => error.message)];
    }, extensionId);
  } finally {
    await page.close();
  }
}

/**
 * Starts Firefox with the extension and lets it read local files.
 *
 * @remarks
 * Newer Firefox versions ask the user before an extension may read local files, as Chromium
 * does. The answer is kept with the extension's permissions in the profile, so a new profile
 * starts with it given. Firefox's own JSON viewer is turned off, because Firefox runs no
 * extension in it. The clipboard may be read without asking, as the test checks what was
 * copied. Pages start light and with reduced motion, because Firefox cannot switch them over
 * WebDriver BiDi. Pages ask for English, so the view shows the texts the test expects.
 *
 * @param viewport - The size of the window.
 * @param allowedSites - The patterns of the websites that are allowed from the start.
 * @returns The running browser.
 */
async function launchFirefox(viewport: Viewport, allowedSites: readonly string[]): Promise<Browser> {
  const { id } = manifest.browser_specific_settings.gecko;
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "xb-firefox-"));
  const permissions = { [id]: { permissions: ["internal:fileSchemeAllowed"], origins: allowedSites } };
  fs.writeFileSync(path.join(profile, "extension-preferences.json"), JSON.stringify(permissions));
  const browser = await puppeteer.launch({
    browser: "firefox",
    executablePath: findBrowser("firefox"),
    headless: true,
    userDataDir: profile,
    defaultViewport: viewport,
    extraPrefsFirefox: {
      "devtools.jsonview.enabled": false,
      "intl.accept_languages": "en-US",
      "intl.locale.requested": "en-US",
      "network.dns.localDomains": INSECURE_HOST,
      "dom.events.testing.asyncClipboard": true,
      "layout.css.prefers-color-scheme.content-override": 1,
      "ui.prefersReducedMotion": 1,
      "extensions.webextensions.uuids": JSON.stringify({ [id]: FIREFOX_EXTENSION_UUID }),
    },
  });
  removeAfter(browser, profile);
  await browser.installExtension(FIREFOX_EXTENSION_DIR);
  EXTENSION_ORIGINS.set(browser, `moz-extension://${FIREFOX_EXTENSION_UUID}`);
  CLOSE_WHEN_ASKED.add(browser);
  return browser;
}

/** The size of the browser window. */
interface Viewport {
  /** The width, in CSS pixels. */
  readonly width: number;
  /** The height, in CSS pixels. */
  readonly height: number;
}
