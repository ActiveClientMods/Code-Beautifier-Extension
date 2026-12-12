/**
 * Measures how smoothly the built extension scrolls and hovers in a large file.
 *
 * @remarks
 * Reports how long a sample takes to open: until the browser has read it, until the view is
 * painted, and until every line is written in the background. Then it measures the page twice, once as it opens and once after Expand all: the
 * time the browser's main thread spends per scroll step and per mouse move, split into style,
 * layout and script. A smooth page stays well under one frame, about 16.7 ms at 60 frames per
 * second. It also reports how long Expand all takes to answer and to finish drawing in the
 * background.
 *
 * Usage: `node tests/tools/profile.ts [sample] [--browser edge|chrome]`, or `bun run profile`. The
 * sample is a file in `samples` or the path of any file, and defaults to `large-catalog.xml`.
 * Run `bun run build` first.
 *
 * @packageDocumentation
 */
import path from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import type { CDPSession, Page } from "puppeteer-core";
import type { BrowserName } from "../../scripts/browsers.ts";
import { ACTION_SELECTOR, waitForElement } from "../e2e/page.ts";
import { closeBrowser, launch } from "./browser.ts";

const SAMPLES_DIR = path.resolve(import.meta.dirname, "..", "..", "samples");
const SCROLL_STEPS = 120;
const HOVER_STEPS = 200;

/** Time the main thread spent so far, in seconds. */
interface Durations {
  /** Working out the styles of elements. */
  style: number;
  /** Working out where elements go. */
  layout: number;
  /** Running scripts. */
  script: number;
  /** All the work of the main thread, the other three included. */
  task: number;
}

/**
 * Reads how long the main thread has spent on each kind of work so far.
 *
 * @param client - The DevTools session of the page.
 * @returns The durations.
 */
async function durations(client: CDPSession): Promise<Durations> {
  const { metrics } = await client.send("Performance.getMetrics");
  const get = (name: string): number => metrics.find((metric) => metric.name === name)?.value ?? 0;
  return {
    style: get("RecalcStyleDuration"),
    layout: get("LayoutDuration"),
    script: get("ScriptDuration"),
    task: get("TaskDuration"),
  };
}

/**
 * Runs steps and describes the main thread's time per step.
 *
 * @param client - The DevTools session of the page.
 * @param steps - How many steps `run` takes.
 * @param run - Takes the steps.
 * @returns For example "4.1 ms (style 0.3, layout 0.2, script 0.6)".
 */
async function measure(client: CDPSession, steps: number, run: () => Promise<void>): Promise<string> {
  const before = await durations(client);
  await run();
  const after = await durations(client);
  const per = (key: keyof Durations): string => (((after[key] - before[key]) * 1000) / steps).toFixed(1);
  return `${per("task")} ms (style ${per("style")}, layout ${per("layout")}, script ${per("script")})`;
}

/**
 * Waits until the browser has drawn two more frames.
 *
 * @param page - The page.
 */
async function nextFrames(page: Page): Promise<void> {
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
}

/**
 * Scrolls a third of the way down, then scrolls and hovers step by step and prints the cost.
 *
 * @param page - The page, with the view built.
 * @param client - Its DevTools session.
 * @param label - What state the page is in.
 */
async function profileScrollAndHover(page: Page, client: CDPSession, label: string): Promise<void> {
  await page.evaluate(() => {
    window.scrollTo({ top: document.documentElement.scrollHeight / 3, behavior: "instant" });
  });
  await nextFrames(page);
  const scroll = await measure(client, SCROLL_STEPS, async () => {
    for (let step = 0; step < SCROLL_STEPS; step++) {
      await page.evaluate(() => {
        window.scrollBy({ top: 80, behavior: "instant" });
      });
      await nextFrames(page);
    }
  });
  const hover = await measure(client, HOVER_STEPS, async () => {
    for (let step = 0; step < HOVER_STEPS; step++) {
      await page.mouse.move(300 + (step % 7) * 20, 120 + ((step * 37) % 600));
      await nextFrames(page);
    }
  });
  const nodes = await page.evaluate(() => document.getElementsByTagName("*").length);
  console.log(
    `${label}: ${nodes.toLocaleString("en")} DOM nodes\n  per scroll step: ${scroll}\n  per mouse move:  ${hover}`,
  );
}

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { browser: { type: "string", default: "edge" } },
});
const sample = positionals[0] ?? "large-catalog.xml";
const file = path.isAbsolute(sample) ? sample : path.join(SAMPLES_DIR, sample);
const browser = await launch(values.browser as BrowserName, { width: 1400, height: 900 });
const page = await browser.newPage();
const client = await page.createCDPSession();
await client.send("Performance.enable");
await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
await page.evaluateOnNewDocument(() => {
  // Notes when the first frame with the view is painted: the next frame starts after it
  new MutationObserver((_, observer) => {
    if (!document.querySelector(".xb-tree")) return;
    observer.disconnect();
    requestAnimationFrame(() =>
      requestAnimationFrame((nextFrame) => {
        document.documentElement.dataset["painted"] = String(nextFrame);
      }),
    );
  }).observe(document, { childList: true, subtree: true });
});
await page.goto(pathToFileURL(file).href, { timeout: 0 });
await waitForElement(page, "html.xb-root[data-painted]", 0);
const opening = await page.evaluate(() => {
  const [navigation] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
  return { read: navigation?.domInteractive ?? 0, painted: Number(document.documentElement.dataset["painted"]) };
});
console.log(
  `Opening ${path.basename(file)}: read by the browser after ${opening.read.toFixed(0)} ms, ` +
    `view painted after ${opening.painted.toFixed(0)} ms`,
);
// Lines far down long lists are written in the background. Scrolling is measured once they all are
await page.waitForFunction(() => document.querySelector(".xb-tree .xb-unwritten") === null, {
  polling: "mutation",
  timeout: 0,
});
const written = await page.evaluate(() => performance.now());
console.log(`  every line written after ${written.toFixed(0)} ms`);
await profileScrollAndHover(page, client, `${path.basename(file)} as it opens`);

const started = Date.now();
await page.evaluate((button) => {
  document.querySelector<HTMLElement>(button)?.click();
}, ACTION_SELECTOR.expandAll);
await nextFrames(page);
const answered = Date.now() - started;
await page.waitForFunction(() => document.querySelector(".xb-tree .xb-placeholder") === null, {
  polling: "mutation",
  timeout: 120_000,
});
console.log(`Expand all: answered in ${answered} ms, everything drawn after ${Date.now() - started} ms`);
await profileScrollAndHover(page, client, "after Expand all");
await closeBrowser(browser);
