/**
 * The marks of search matches next to the scrollbar, and the lines written for them.
 *
 * @packageDocumentation
 */
import { ACTION_SELECTOR, afterFrames, clickAction, SELECTOR } from "../page.ts";
import { emulateColorScheme, type OpenedSample } from "./opened-sample.ts";
import { ACTION, levelAction } from "../../../src/view/actions.ts";

/**
 * Checks that the mark of the current match sits where its line is on the page, also when lines wrap.
 *
 * @param sample - The open sample.
 */
export async function checkMarkPlacement(sample: OpenedSample): Promise<void> {
  const { page, check } = sample;
  const placed = await page
    .waitForFunction(
      (s) =>
        document.querySelector(s.searchMarkCurrent) !== null ||
        document.querySelector<HTMLElement>(s.searchMarks)?.hidden,
      { polling: "mutation", timeout: 3000 },
      SELECTOR,
    )
    .then(() =>
      page.evaluate((s) => {
        const mark = document.querySelector<HTMLElement>(s.searchMarkCurrent);
        const line = document.querySelector(s.currentMatch);
        if (!mark || !line) return null;
        const top = ((line.getBoundingClientRect().top + window.scrollY) / document.documentElement.scrollHeight) * 100;
        return { mark: parseFloat(mark.style.top), line: top };
      }, SELECTOR),
    )
    .catch(() => undefined);
  if (placed !== null) {
    check(
      "the current match is marked where its line is",
      placed !== undefined && Math.abs(placed.mark - placed.line) < 0.2,
      JSON.stringify(placed),
    );
  }
}

/**
 * Checks that the lines far down a long list are written in the background, every one of them.
 *
 * @param sample - The open sample.
 */
export async function checkWrittenLines(sample: OpenedSample): Promise<void> {
  const { page, check } = sample;
  const allWritten = await page
    .waitForFunction(() => document.querySelector(".xb-tree .xb-unwritten") === null, {
      polling: "mutation",
      timeout: 10_000,
    })
    .then(
      () => true,
      () => false,
    );
  const empty = await page.$$eval(".xb-opening-line", (lines) => lines.filter((line) => !line.textContent).length);
  check("every line of a long list is written", allWritten && empty === 0, `${empty} empty`);
}

/**
 * Checks that quick steps with smooth scrolling on go to each match at once, so the page stays still afterwards.
 *
 * @param sample - The open sample.
 */
export async function checkQuickSteps(sample: OpenedSample): Promise<void> {
  const { page, check, canEmulateMedia } = sample;
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "no-preference" }]);
  const steps = await page.evaluate(
    (s, a) => {
      const button = document.querySelector<HTMLElement>(a.searchNext);
      for (let step = 0; step < 10; step++) button?.click();
      const current = document.querySelector(s.currentMatch);
      const box = current?.getBoundingClientRect();
      return {
        inView: box !== undefined && box.top >= 0 && box.bottom <= window.innerHeight,
        // A jump that is there at once lets its line glow at once, one still scrolling waits for its end
        glows: current?.closest(s.arriving) !== null,
        scrolledTo: window.scrollY,
      };
    },
    SELECTOR,
    ACTION_SELECTOR,
  );
  // A smooth scroll still going would move the page by the next frame
  await afterFrames(page);
  const moved = (await page.evaluate(() => window.scrollY)) - steps.scrolledTo;
  await emulateColorScheme(page, "light", canEmulateMedia);
  check("quick steps keep up with the current match", steps.inView, JSON.stringify(steps));
  if (canEmulateMedia) check("the last of quick steps is there at once and glows", steps.glows, JSON.stringify(steps));
  check("after quick steps the page stays still", moved === 0, String(moved));
}

/**
 * Checks that the strip next to the scrollbar marks the matches, and that a click on a mark goes to its match.
 *
 * @param sample - The open sample.
 */
export async function checkMarkStrip(sample: OpenedSample): Promise<void> {
  const { page, check } = sample;
  const marks = await page.evaluate((s) => {
    const all = [...document.querySelectorAll<HTMLElement>(s.searchMark)];
    const target = all[Math.floor(all.length / 2)];
    target?.click();
    return {
      shown: document.querySelector<HTMLElement>(s.searchMarks)?.hidden === false,
      count: all.length,
      current: document.querySelectorAll(s.searchMarkCurrent).length,
      index: Number(target?.dataset["index"]),
      title: target?.title.replace(/,/g, ""),
      counter: document.querySelector(s.searchCounter)?.textContent ?? "",
      line: document.querySelector<HTMLElement>(s.currentMatch)?.dataset["line"],
    };
  }, SELECTOR);
  check("the matches are marked next to the scrollbar", marks.shown && marks.count > 10, JSON.stringify(marks));
  check("one mark stands for the current match", marks.current === 1, JSON.stringify(marks));
  check("a click on a mark goes to its match", marks.counter.startsWith(`${marks.index + 1} of `), marks.counter);
  check("the mark says the line of its match", marks.title === `Line ${marks.line}`, JSON.stringify(marks));
  // The marks follow the tree in the next animation frame, which can take a while on a slow machine
  const waitFor = (test: (s: typeof SELECTOR) => boolean): Promise<boolean> =>
    page.waitForFunction(test, { timeout: 3000 }, SELECTOR).then(
      () => true,
      () => false,
    );
  await page.bringToFront();
  await clickAction(page, ACTION.collapseAll);
  const hidden = await waitFor((s) => document.querySelector<HTMLElement>(s.searchMarks)?.hidden === true);
  check("without a scrollbar there are no marks", hidden);
  await clickAction(page, levelAction(1));
  await waitFor((s) => document.querySelector(s.searchMarkCurrent) !== null);
  const folded = await page.evaluate((s) => {
    const mark = document.querySelector<HTMLElement>(s.searchMarkCurrent);
    let outermost: Element | null = null;
    for (
      let block = document.querySelector(s.currentMatch)?.closest(s.element);
      block;
      block = block.parentElement?.closest(s.element)
    ) {
      if (block.matches(s.folded)) outermost = block;
    }
    const line = outermost?.querySelector(`:scope > ${s.openingLine}`);
    const page = document.documentElement;
    const top = line ? ((line.getBoundingClientRect().top + window.scrollY) / page.scrollHeight) * 100 : NaN;
    return { mark: parseFloat(mark?.style.top ?? ""), line: top };
  }, SELECTOR);
  check(
    "a match in a folded entry is marked at the entry's line",
    Math.abs(folded.mark - folded.line) < 0.2,
    JSON.stringify(folded),
  );
  await clickAction(page, ACTION.searchNext);
}
