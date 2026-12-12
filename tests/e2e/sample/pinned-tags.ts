/**
 * The opening tags pinned under the toolbar while scrolling through long elements.
 *
 * @packageDocumentation
 */
import { clickAction, SELECTOR, waitUntil } from "../page.ts";
import type { OpenedSample } from "./opened-sample.ts";
import { ACTION } from "../../../src/view/actions.ts";

/**
 * Checks that deep inside a long element, the opening tags around it stay pinned under the toolbar.
 *
 * @param sample - The open sample.
 */
export async function checkStickyHeaders(sample: OpenedSample): Promise<void> {
  const { page, check } = sample;
  await clickAction(page, ACTION.expandAll);
  await page.evaluate(() => {
    window.scrollTo({ top: document.documentElement.scrollHeight / 2, behavior: "instant" });
  });
  // The pinned tags follow the scroll in the next frame, and lines still being drawn can move them
  await waitUntil(page, (selector) => document.querySelectorAll(selector).length === 5, SELECTOR.stickyLine);
  const pinned = await page.evaluate(
    (s) => Array.from(document.querySelectorAll<HTMLElement>(s.stickyLine), (line) => line.dataset["line"] ?? ""),
    SELECTOR,
  );
  check("sticky headers show the enclosing elements", pinned.length === 5, JSON.stringify(pinned));
  await page.click(SELECTOR.stickyLine);
  await waitUntil(
    page,
    (s, line) => document.querySelector<HTMLElement>(`${s.selected} > ${s.openingLine}`)?.dataset["line"] === line,
    SELECTOR,
    pinned[0] ?? "",
  );
  const target = await page.evaluate(
    (s) => document.querySelector<HTMLElement>(`${s.selected} > ${s.openingLine}`)?.dataset["line"] ?? "",
    SELECTOR,
  );
  check("clicking a sticky header goes to its element", target === pinned[0], `${pinned[0] ?? ""} vs ${target}`);
}

/**
 * Checks that scrolling down past the end of nested elements takes their pinned tags away one by
 * one, innermost first, without coming back in between.
 *
 * @param sample - The open sample.
 */
export async function checkPinnedTagsGoing(sample: OpenedSample): Promise<void> {
  const { page, check } = sample;
  await clickAction(page, ACTION.expandAll);
  // Unfolded lines are drawn while the browser is idle
  await waitUntil(
    page,
    (selector) =>
      Array.from(document.querySelectorAll(selector)).some((line) => line.textContent.includes('name="Note"')),
    SELECTOR.openingLine,
  );
  const counts = await page.evaluate(async (s) => {
    const frames = (): Promise<unknown> =>
      new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const note = Array.from(document.querySelectorAll<HTMLElement>(s.openingLine)).find((line) =>
      line.textContent.includes('name="Note"'),
    );
    const top = document.querySelector(s.toolbar)?.getBoundingClientRect().bottom ?? 0;
    if (!note) return [];
    const lineHeight = note.getBoundingClientRect().height;
    window.scrollTo({ top: note.getBoundingClientRect().top + window.scrollY - top, behavior: "instant" });
    const seen: number[] = [];
    for (let moved = 0; moved < 7 * lineHeight; moved += 4) {
      window.scrollBy({ top: 4, behavior: "instant" });
      await frames();
      seen.push(document.querySelectorAll(s.stickyLine).length);
    }
    return seen;
  }, SELECTOR);
  check(
    "pinned tags go away one by one while scrolling down",
    counts.length > 0 && counts.every((count, index) => index === 0 || count <= (counts[index - 1] ?? 0)),
    counts.join(","),
  );
}
