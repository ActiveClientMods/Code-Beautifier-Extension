/**
 * Selecting entries of a sample: by a click, by the breadcrumbs and by the keys.
 *
 * @packageDocumentation
 */
import type { Page } from "puppeteer-core";
import { ACTION_SELECTOR, clickAction, SELECTOR } from "../page.ts";
import type { OpenedSample } from "./opened-sample.ts";
import { levelAction } from "../../../src/view/actions.ts";

/** Where the selection is, as the keys move it. */
interface KeyState {
  /** The line of the selected entry. */
  readonly line: string;
  /** Whether the selected entry is folded. */
  readonly folded: boolean;
  /** Whether the selected entry can be folded. */
  readonly foldable: boolean;
  /** Whether the selected entry is the top-level entry the first selection was in. */
  readonly top: boolean;
  /** The line of the first entry. */
  readonly first: string;
  /** The line of the last entry shown. */
  readonly last: string;
}

/**
 * Checks that a click selects a tag, and the breadcrumbs, Copy element and the keys that follow.
 *
 * @param sample - The open sample.
 */
export async function checkSelection(sample: OpenedSample): Promise<void> {
  const { page, check } = sample;
  const selection = await page.evaluate(
    (s, a) => {
      const opening =
        document.querySelector<HTMLElement>(`${s.tree} ${s.element} ${s.element} ${s.openingLine}`) ??
        document.querySelector<HTMLElement>(`${s.tree} ${s.element} ${s.openingLine}`);
      if (!opening) return null;
      opening.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
      opening.click();
      // The first breadcrumb stands for the top-level entry the line is in.
      let top = opening.closest(s.element);
      while (top?.parentElement?.closest(s.element)) top = top.parentElement.closest(s.element);
      top?.setAttribute("data-test-top", "");
      return {
        selected: document.querySelector(s.selected) !== null,
        crumbs: Array.from(document.querySelectorAll(s.crumb), (crumb) => crumb.textContent),
        copyEnabled: document.querySelector<HTMLButtonElement>(a.copyElement)?.disabled === false,
      };
    },
    SELECTOR,
    ACTION_SELECTOR,
  );
  if (!selection) return;
  check("clicking a tag selects it", selection.selected);
  check("breadcrumbs show its path", selection.crumbs.length >= 1, JSON.stringify(selection.crumbs));
  check("Copy element is enabled", selection.copyEnabled);
  const jumped = await page.evaluate((s) => {
    document.querySelector<HTMLElement>(s.crumb)?.click();
    return document.querySelector(s.selected) === document.querySelector(`${s.tree} > [data-test-top]`);
  }, SELECTOR);
  check("breadcrumb click selects that entry", jumped);
  await checkKeys(sample);
}

/**
 * Checks that the keys move the selection in the focused tree, and that right and left unfold and fold.
 *
 * @param sample - The open sample.
 */
async function checkKeys(sample: OpenedSample): Promise<void> {
  const { page, check } = sample;
  await clickAction(page, levelAction(1));
  await page.focus(SELECTOR.tree);
  const start = await readKeyState(page);
  await page.keyboard.press("ArrowDown");
  const down = await readKeyState(page);
  check("arrow down selects the next entry", Number(down.line) > Number(start.line), `${start.line} to ${down.line}`);
  if (down.foldable) {
    await page.keyboard.press("ArrowRight");
    const right = await readKeyState(page);
    await page.keyboard.press("ArrowLeft");
    const left = await readKeyState(page);
    check("arrow right unfolds and left folds again", !right.folded && left.folded, JSON.stringify([right, left]));
  }
  await page.keyboard.press("ArrowLeft");
  check("arrow left goes to the parent", (await readKeyState(page)).top);
  await page.keyboard.press("End");
  const end = await readKeyState(page);
  check("End selects the last entry shown", end.line === end.last, `${end.line} of ${end.last}`);
  await page.keyboard.press("Home");
  const home = await readKeyState(page);
  check("Home selects the first entry", home.line === home.first, `${home.line} of ${home.first}`);
}

/**
 * Reads where the selection is.
 *
 * @param page - The page of the sample.
 * @returns The line of the selected entry, how it is folded, and the lines of the first and the last entry.
 */
function readKeyState(page: Page): Promise<KeyState> {
  return page.evaluate((s) => {
    const view = document.querySelector(s.selected);
    const shown = Array.from(document.querySelectorAll<HTMLElement>(`${s.tree} ${s.element} > ${s.openingLine}`));
    return {
      line: view?.querySelector(`:scope > ${s.openingLine}`)?.getAttribute("data-line") ?? "",
      folded: view?.classList.contains(s.folded.slice(1)) ?? false,
      foldable: view !== null && !view.classList.contains(s.leaf.slice(1)),
      top: view?.hasAttribute("data-test-top") ?? false,
      first: shown[0]?.getAttribute("data-line") ?? "",
      last:
        shown
          .filter((line) => line.offsetParent !== null)
          .at(-1)
          ?.getAttribute("data-line") ?? "",
    };
  }, SELECTOR);
}
