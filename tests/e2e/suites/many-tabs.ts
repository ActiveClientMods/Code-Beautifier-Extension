/**
 * What the tabs do when they don't fit in one row: shrink, scroll or wrap.
 *
 * @packageDocumentation
 */
import path from "node:path";
import type { Browser, Page } from "puppeteer-core";
import { afterFrames, clickAction, listenFor, SELECTOR, waitUntil } from "../page.ts";
import { OUT_DIR, sampleUrl } from "../paths.ts";
import type { Check, Report } from "../report.ts";
import { forgetStored, openPage, openWorkspace, restoreWorkspace } from "./extension-pages.ts";

/** How the row of tabs looks, as `testManyTabs` checks it. */
interface StripLook {
  /** What the strip does with many tabs, as it says: `shrink`, `scroll` or `wrap`. */
  readonly mode: string;
  /** How many rows the tabs are in. */
  readonly rows: number;
  /** How far the row of tabs is scrolled sideways, in pixels. */
  readonly scrollLeft: number;
  /** Whether the tabs are wider than the row, so it scrolls. */
  readonly overflows: boolean;
  /** Whether the tabs are taller than the row, so it scrolls up and down. */
  readonly scrollsUpAndDown: boolean;
  /** Whether the tab in front reaches the bottom of the strip, so it runs into the toolbar. */
  readonly frontRunsIntoToolbar: boolean;
  /** Whether the tab in front is wholly in view. */
  readonly frontInView: boolean;
  /** The width of the narrowest name of a tab behind, in pixels. */
  readonly narrowestName: number;
  /** How many names of tabs behind are cut short. */
  readonly cutNames: number;
  /** Where the toolbar of the file sticks, as its `top` style, such as `40px`. */
  readonly toolbarTop: string;
  /** The height of the strip, in pixels. */
  readonly stripHeight: number;
}

/**
 * Opens the workspace with one tab, whose row must not scroll, and then with more tabs than fit in
 * one row. Checks each way of the setting Many tabs, chosen on the settings page while the
 * workspace is open: shrinking with the tab in front in view, the mouse wheel, scrolling and wrapping.
 *
 * @param browser - The browser with the extension.
 * @param report - Collects the results.
 */
export async function testManyTabs(browser: Browser, report: Report): Promise<void> {
  const name = "many tabs";
  console.log(name);
  const opened = await openWorkspace(browser);
  if (!opened) return;
  const settings = await openPage(browser, "options.html", "the settings page");
  if (!settings) {
    await opened.page.close();
    return;
  }
  const { page } = opened;
  const check = report.checksOf(name);
  const url = sampleUrl("sample.xml");
  const tabs = Array.from({ length: 30 }, (_, index) => ({
    id: `t${String(index)}`,
    name: `order-${String(index + 1)}.xml`,
    location: { kind: "url", url },
    pinned: false,
  }));
  await page.bringToFront();
  await restoreWorkspace(page, { workspace: { tabs: tabs.slice(0, 1), activeId: "t0" } });
  const single = await look(page);
  check(
    "with one tab the row of tabs does not scroll, and the tab runs into the toolbar",
    !single.overflows && !single.scrollsUpAndDown && single.frontRunsIntoToolbar,
    JSON.stringify(single),
  );
  await restoreWorkspace(page, { workspace: { tabs, activeId: "t27" } });

  await checkShrinking(page, check);
  await checkScrollingAndWrapping(page, settings.page, check);

  const errors = [...opened.errors, ...settings.errors];
  check("no script errors", errors.length === 0, errors.join(" | "));
  await forgetStored(page, ["workspace", "settings"]);
  await settings.page.close();
  await page.close();
}

/**
 * Checks Shrink, the way of the setting at first: after a restore the tab in front is in view,
 * names keep a few letters, and the mouse wheel scrolls the row.
 *
 * @param page - The workspace.
 * @param check - Records the checks.
 */
async function checkShrinking(page: Page, check: Check): Promise<void> {
  const shrunk = await look(page);
  check(
    "after a restore the tab in front is in view, at the end of a row that scrolls sideways only",
    shrunk.overflows && !shrunk.scrollsUpAndDown && shrunk.scrollLeft > 0 && shrunk.frontInView,
    JSON.stringify(shrunk),
  );
  check("shrunk tabs keep room for a few letters of their names", shrunk.narrowestName >= 30, JSON.stringify(shrunk));
  const middle = await page.$eval(SELECTOR.tabList, (list) => {
    const { x, y, width, height } = list.getBoundingClientRect();
    return { x: x + width / 2, y: y + height / 2 };
  });
  await page.mouse.move(middle.x, middle.y);
  const scrolled = await listenFor(page, SELECTOR.tabList, "scroll");
  await page.mouse.wheel({ deltaY: -200 });
  await scrolled();
  const wheeled = await look(page);
  const pageScroll = await page.evaluate(() => scrollY);
  check(
    "the mouse wheel scrolls the row of tabs sideways, not the page",
    wheeled.scrollLeft < shrunk.scrollLeft && pageScroll === 0,
    `${String(shrunk.scrollLeft)} to ${String(wheeled.scrollLeft)}, page at ${String(pageScroll)}`,
  );
}

/**
 * Chooses Scroll and then Wrap on the settings page, and checks how the row of tabs looks each time.
 *
 * @param page - The workspace.
 * @param options - The settings page.
 * @param check - Records the checks.
 */
async function checkScrollingAndWrapping(page: Page, options: Page, check: Check): Promise<void> {
  const choose = async (mode: string): Promise<StripLook> => {
    await clickAction(options, `many-tabs-${mode}`);
    await waitUntil(
      page,
      (strip, mode) => document.querySelector<HTMLElement>(strip)?.dataset["manyTabs"] === mode,
      SELECTOR.tabStrip,
      mode,
    );
    // The toolbar learns the height of the strip from a resize observer, in the next frame
    await afterFrames(page);
    return look(page);
  };
  const scrolled = await choose("scroll");
  check("a way chosen on the settings page is taken at once", scrolled.mode === "scroll", scrolled.mode);
  check(
    "with Scroll the names stay whole, the row scrolls sideways only and the tab in front is in view",
    scrolled.cutNames === 0 && scrolled.overflows && !scrolled.scrollsUpAndDown && scrolled.frontInView,
    JSON.stringify(scrolled),
  );
  const wrapped = await choose("wrap");
  check(
    "with Wrap the tabs go on in more rows, with whole names, and nothing scrolls",
    wrapped.mode === "wrap" &&
      wrapped.rows > 1 &&
      !wrapped.overflows &&
      !wrapped.scrollsUpAndDown &&
      wrapped.cutNames === 0,
    JSON.stringify(wrapped),
  );
  check(
    "the toolbar of the file stays below every row of tabs",
    wrapped.toolbarTop === `${String(wrapped.stripHeight)}px`,
    `${wrapped.toolbarTop} for a strip ${String(wrapped.stripHeight)}px high`,
  );
  await page.screenshot({ path: path.join(OUT_DIR, "many-tabs-wrap.png") });
}

/**
 * Measures how the row of tabs looks.
 *
 * @param page - The workspace.
 * @returns The measures.
 */
function look(page: Page): Promise<StripLook> {
  return page.evaluate((s) => {
    const strip = document.querySelector<HTMLElement>(s.tabStrip);
    const list = document.querySelector<HTMLElement>(s.tabList);
    const toolbar = document.querySelector(`${s.view}:not([hidden]) ${s.toolbar}`);
    const front = document.querySelector(`${s.tab}[aria-selected="true"]`)?.getBoundingClientRect();
    const row = list?.getBoundingClientRect();
    const names = Array.from(
      document.querySelectorAll<HTMLElement>(`${s.tab}:not([aria-selected="true"]) ${s.tabLabel}`),
    );
    return {
      mode: strip?.dataset["manyTabs"] ?? "",
      rows: new Set(Array.from(document.querySelectorAll(s.tab), (tab) => Math.round(tab.getBoundingClientRect().top)))
        .size,
      scrollLeft: list?.scrollLeft ?? 0,
      overflows: list ? list.scrollWidth > list.clientWidth : false,
      scrollsUpAndDown: list ? list.scrollHeight > list.clientHeight : false,
      frontRunsIntoToolbar:
        front !== undefined &&
        strip !== null &&
        Math.round(front.bottom) === Math.round(strip.getBoundingClientRect().bottom),
      frontInView:
        front !== undefined && row !== undefined && front.left >= row.left - 1 && front.right <= row.right + 1,
      narrowestName: Math.min(...names.map((label) => label.getBoundingClientRect().width)),
      cutNames: names.filter((label) => label.scrollWidth > label.clientWidth).length,
      toolbarTop: toolbar ? getComputedStyle(toolbar).top : "",
      stripHeight: strip?.offsetHeight ?? 0,
    };
  }, SELECTOR);
}
