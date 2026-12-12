/**
 * Source view and Wrap.
 *
 * @packageDocumentation
 */
import { CLASS } from "../../../src/view/classes.ts";
import { clickAction, SELECTOR, switchView } from "../page.ts";
import type { OpenedSample } from "./opened-sample.ts";
import { ACTION } from "../../../src/view/actions.ts";

/**
 * Checks that Source view shows the file as it is, and that Wrap turns wrapping off.
 *
 * @param sample - The open sample.
 */
export async function checkSourceAndWrap(sample: OpenedSample): Promise<void> {
  const { page, check, format, raw, expected } = sample;
  await switchView(page, "source");
  const source = await page.evaluate((s) => {
    const pre = document.querySelector<HTMLElement>(s.source);
    return {
      shown: pre !== null && pre.offsetParent !== null,
      text: pre?.textContent ?? "",
      treeHidden: document.querySelector<HTMLElement>(s.tree)?.offsetParent === null,
    };
  }, SELECTOR);
  check("Source view shows the file", source.shown && source.treeHidden && source.text.length > 0 === raw.length > 0);
  if (expected.ok) {
    const sourceBack = await format.describe(source.text);
    check("Source view text is well-formed", sourceBack.ok, sourceBack.ok ? "" : sourceBack.error);
  }
  await switchView(page, "formatted");
  await clickAction(page, ACTION.wrap);
  const noWrap = await page.evaluate(
    (view, className) => document.querySelector(view)?.classList.contains(className) === true,
    SELECTOR.view,
    CLASS.noWrap,
  );
  check("Wrap turns wrapping off", noWrap);
  await clickAction(page, ACTION.wrap);
}
