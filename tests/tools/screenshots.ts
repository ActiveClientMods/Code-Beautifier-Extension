/**
 * Takes the screenshots of the README and the docs, in light and dark mode.
 *
 * @remarks
 * Each language opens a sample and runs a query, so the shot shows highlighting, folding, a
 * selection with its path in the bottom bar and the counter of the search box. The page of tabs
 * opens with stored tabs, once with an e-invoice whose embedded PDF is hidden and once with a
 * comparison of two invoices. The settings page is shot as it opens. Motion is reduced, so no
 * shot catches an animation halfway. The files go to `docs/images`, named after the shot and the
 * colour scheme, such as `xml-dark.png`.
 *
 * Usage: `node tests/tools/screenshots.ts [--browser edge|chrome]`, or `bun run screenshots`, which
 * builds first.
 *
 * @packageDocumentation
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import type { Browser, Page } from "puppeteer-core";
import type { BrowserName } from "../../scripts/browsers.ts";
import { CLASS } from "../../src/view/classes.ts";
import { afterFrames, animationsDone, waitForElement } from "../e2e/page.ts";
import { closeBrowser, launch, openExtensionPage } from "./browser.ts";
import { ACTION, actionSelector } from "../../src/view/actions.ts";

const ROOT = path.resolve(import.meta.dirname, "..", "..");
const OUT_DIR = path.join(ROOT, "docs", "images");
const SAMPLES_DIR = path.join(ROOT, "samples");
/** Where the two invoices of the comparison are written, in the test output that git ignores. */
const COMPARE_DIR = path.join(ROOT, "tests", "out", "screenshots");
const VIEWPORT = { width: 1280, height: 800 };
const SCHEMES = ["light", "dark"] as const;

/** A shot of a sample, with the query that selects something in it. */
interface SampleShot {
  /** The start of the file names, such as `xml`. */
  readonly name: string;
  /** The sample, a file in `samples`. */
  readonly sample: string;
  /** What is typed into the search box. */
  readonly query: string;
}

const SAMPLE_SHOTS: readonly SampleShot[] = [
  { name: "xml", sample: "einvoice-xrechnung-ubl-large.xml", query: "//cac:InvoiceLine[cbc:ID='3']" },
  { name: "yaml", sample: "kubernetes-app.yaml", query: "$..containers[?(@.name == 'web')]" },
  { name: "json", sample: "api-response.json", query: "$[?(@.status == 'open')]" },
];

/** What changes from the simple e-invoice to its corrected copy: 10 hours instead of 8. */
const CORRECTIONS: readonly (readonly [from: string, to: string])[] = [
  [
    "Totals: 8 h x 120.00 + 85.00 = 1,045.00 net, 19 % VAT = 198.55, payable 1,243.55",
    "Totals: 10 h x 120.00 + 85.00 = 1,285.00 net, 19 % VAT = 244.15, payable 1,529.15",
  ],
  ["RE-2026-0042", "RE-2026-0043"],
  ["Thank you for your order.", "Corrects RE-2026-0042: 10 hours instead of 8."],
  ['unitCode="HUR">8<', 'unitCode="HUR">10<'],
  ["960.00", "1200.00"],
  ["1045.00", "1285.00"],
  ["198.55", "244.15"],
  ["1243.55", "1529.15"],
];

/** A tab as the page of tabs stores it. */
interface StoredTab {
  /** Tells the tab apart from the others. */
  readonly id: string;
  /** The name of its file. */
  readonly name: string;
  /** Where its file is read from, such as `{ kind: "url", url }`. */
  readonly location: Readonly<Record<string, string>>;
  /** Whether it is pinned. */
  readonly pinned: boolean;
  /** The group it is in, if any. */
  readonly groupId?: string;
}

/**
 * Returns a stored tab that reads a file by its address.
 *
 * @param id - The tab's id.
 * @param file - The file's path.
 * @param more - Other fields of the tab, such as its pin or group.
 * @returns The tab.
 */
function fileTab(id: string, file: string, more: Partial<StoredTab> = {}): StoredTab {
  return {
    id,
    name: path.basename(file),
    location: { kind: "url", url: pathToFileURL(file).href },
    pinned: false,
    ...more,
  };
}

/**
 * Waits until the page is still: its fonts are loaded, every line on screen is written, no
 * animation runs and the pinned opening tags are drawn for where the page is scrolled.
 *
 * @param page - The page.
 */
async function settle(page: Page): Promise<void> {
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.waitForFunction(
    (unwritten) =>
      Array.from(document.querySelectorAll(`.${unwritten}`)).every((element) => {
        const box = element.getBoundingClientRect();
        return box.height === 0 || box.bottom < 0 || box.top > innerHeight;
      }),
    { polling: "raf" },
    CLASS.unwritten,
  );
  await animationsDone(page);
  await afterFrames(page);
}

/**
 * Waits until the shown view has a selected line, which a query selects once it runs.
 *
 * @param page - The page.
 * @param view - The selector of the shown view.
 */
async function waitForSelection(page: Page, view = ""): Promise<void> {
  await waitForElement(page, `${view} .${CLASS.selected}`.trim());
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
  ]);
}

/**
 * Scrolls so that the first line under the pinned opening tags is shown whole, not cut by them.
 *
 * @param page - The page.
 */
async function alignUnderPinnedTags(page: Page): Promise<void> {
  await page.evaluate(
    (pinnedClass, lineClass) => {
      const pinned = document.querySelector(`.${pinnedClass}`)?.getBoundingClientRect();
      if (!pinned || pinned.height === 0) return;
      const line = document
        .elementsFromPoint(pinned.left + 200, pinned.bottom + 1)
        .find((element) => element.classList.contains(lineClass));
      if (line) window.scrollBy({ top: line.getBoundingClientRect().bottom - pinned.bottom, behavior: "instant" });
    },
    CLASS.stickyHeaders,
    CLASS.line,
  );
  await settle(page);
}

/**
 * Opens a sample, runs its query and shoots it in both colour schemes.
 *
 * @param browser - The browser with the extension.
 * @param shot - The sample and its query.
 */
async function shootSample(browser: Browser, shot: SampleShot): Promise<void> {
  const page = await browser.newPage();
  await useScheme(page, "light");
  await page.goto(pathToFileURL(path.join(ROOT, "samples", shot.sample)).href);
  await waitForElement(page, `.${CLASS.tree}`);
  await page.click(`.${CLASS.searchInput}`);
  await page.keyboard.type(shot.query);
  await page.keyboard.press("Enter");
  // The pointer rests on the title, so no line is hovered, and the box shows no focus ring
  await page.mouse.move(40, 20);
  await page.evaluate(() => {
    (document.activeElement as HTMLElement | null)?.blur();
  });
  await waitForSelection(page);
  await settle(page);
  await alignUnderPinnedTags(page);
  for (const scheme of SCHEMES) {
    await useScheme(page, scheme);
    await settle(page);
    await page.screenshot({ path: path.join(OUT_DIR, `${shot.name}-${scheme}.png`) });
  }
  await page.close();
}

/**
 * Opens the page of tabs with stored tabs.
 *
 * @param browser - The browser with the extension.
 * @param workspace - The tabs, their groups and the one in front, as the page stores them.
 * @returns The page, loaded again with the stored tabs.
 * @throws When the page of tabs cannot be opened.
 */
async function openTabs(browser: Browser, workspace: object): Promise<Page> {
  const page = await browser.newPage();
  await useScheme(page, "light");
  if (!(await openExtensionPage(page, "workspace.html"))) throw new Error("The page of tabs could not be opened");
  await page.evaluate(async (stored) => {
    await chrome.storage.local.set({ workspace: stored });
  }, workspace);
  await page.reload();
  return page;
}

/**
 * Shoots a page in both colour schemes, with the pointer and the focus out of the way.
 *
 * @param page - The page.
 * @param name - The start of the file names, such as `tabs`.
 */
async function shootBothSchemes(page: Page, name: string): Promise<void> {
  await page.mouse.move(VIEWPORT.width - 10, VIEWPORT.height - 5);
  await page.evaluate(() => {
    (document.activeElement as HTMLElement | null)?.blur();
  });
  for (const scheme of SCHEMES) {
    await useScheme(page, scheme);
    await settle(page);
    await page.screenshot({ path: path.join(OUT_DIR, `${name}-${scheme}.png`) });
  }
}

/**
 * Shoots the page of tabs with a pinned tab, a group of e-invoices and the embedded PDF of the
 * one in front hidden behind its badge.
 *
 * @param browser - The browser with the extension.
 */
async function shootTabs(browser: Browser): Promise<void> {
  const sample = (file: string): string => path.join(SAMPLES_DIR, file);
  const page = await openTabs(browser, {
    tabs: [
      fileTab("orders", sample("api-response.json"), { pinned: true }),
      fileTab("xrechnung", sample("einvoice-xrechnung-ubl-large.xml"), { groupId: "invoices" }),
      fileTab("en16931", sample("zugferd-en16931.xml"), { groupId: "invoices" }),
      fileTab("extended", sample("zugferd-extended.xml"), { groupId: "invoices" }),
      fileTab("k8s", sample("kubernetes-app.yaml")),
      fileTab("pom", sample("maven-pom.xml")),
    ],
    groups: [{ id: "invoices", name: "Invoices", color: "blue", pinned: false, collapsed: false }],
    activeId: "xrechnung",
  });
  const view = `.${CLASS.view}:not([hidden])`;
  await waitForElement(page, `${view} .${CLASS.tree}`);
  await page.click(`${view} ${actionSelector(ACTION.hideLongValues)}`);
  await page.click(`${view} .${CLASS.searchInput}`);
  await page.keyboard.type("//cbc:EmbeddedDocumentBinaryObject[@mimeCode='application/pdf']");
  await page.keyboard.press("Enter");
  await waitForSelection(page, view);
  await settle(page);
  // The PDF opens folded, so its badge shows once the element is unfolded
  await page.evaluate(
    (selected, toggle) => {
      document.querySelector(selected)?.querySelector<HTMLElement>(toggle)?.click();
    },
    `${view} .${CLASS.selected}`,
    `.${CLASS.foldToggle}`,
  );
  await waitForElement(page, `${view} .${CLASS.selected} .${CLASS.attachment}`);
  await settle(page);
  await alignUnderPinnedTags(page);
  await shootBothSchemes(page, "tabs");
  await page.close();
}

/**
 * Shoots a comparison of the simple e-invoice with a corrected copy, side by side.
 *
 * @param browser - The browser with the extension.
 * @throws When a correction no longer matches the sample.
 */
async function shootComparison(browser: Browser): Promise<void> {
  const original = fs.readFileSync(path.join(SAMPLES_DIR, "einvoice-ubl-simple.xml"), "utf8");
  const corrected = CORRECTIONS.reduce((text, [from, to]) => {
    if (!text.includes(from)) throw new Error(`The sample no longer has "${from}"`);
    return text.replaceAll(from, to);
  }, original);
  fs.mkdirSync(COMPARE_DIR, { recursive: true });
  const left = path.join(COMPARE_DIR, "RE-2026-0042.xml");
  const right = path.join(COMPARE_DIR, "RE-2026-0043.xml");
  fs.writeFileSync(left, original);
  fs.writeFileSync(right, corrected);
  const comparison = { kind: "compare", leftId: "sent", rightId: "corrected", layout: "split", text: "formatted" };
  const page = await openTabs(browser, {
    tabs: [
      fileTab("sent", left),
      fileTab("corrected", right),
      { id: "comparison", name: "RE-2026-0042.xml ↔ RE-2026-0043.xml", location: comparison, pinned: false },
    ],
    activeId: "comparison",
  });
  await waitForElement(page, `.${CLASS.compare}:not([hidden]) .${CLASS.diffRow}`);
  await page.keyboard.press("F7");
  await waitForElement(page, `.${CLASS.compare}:not([hidden]) .${CLASS.currentChange}`);
  await settle(page);
  await page.evaluate(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  });
  await shootBothSchemes(page, "compare");
  await page.close();
}

/**
 * Shoots the settings page in both colour schemes.
 *
 * @param browser - The browser with the extension.
 */
async function shootSettings(browser: Browser): Promise<void> {
  const page = await browser.newPage();
  if (!(await openExtensionPage(page, "options.html"))) throw new Error("The settings page could not be opened");
  await waitForElement(page, `.${CLASS.option}`);
  for (const scheme of SCHEMES) {
    await useScheme(page, scheme);
    await settle(page);
    await page.screenshot({ path: path.join(OUT_DIR, `settings-${scheme}.png`) });
  }
  await page.close();
}

const { values } = parseArgs({ options: { browser: { type: "string", default: "edge" } } });
const browserName = values.browser as Exclude<BrowserName, "firefox">;
const browser = await launch(browserName, VIEWPORT);
try {
  for (const shot of SAMPLE_SHOTS) await shootSample(browser, shot);
  await shootTabs(browser);
  await shootComparison(browser);
  await shootSettings(browser);
  console.log(`Screenshots written to ${path.relative(ROOT, OUT_DIR)}`);
} finally {
  await closeBrowser(browser);
}
