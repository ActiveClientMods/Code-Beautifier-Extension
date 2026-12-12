/**
 * Folding a sample: Expand all, Collapse all and the levels.
 *
 * @packageDocumentation
 */
import { clickAction, countVisible, SELECTOR } from "../page.ts";
import type { OpenedSample } from "./opened-sample.ts";
import { ACTION, levelAction } from "../../../src/view/actions.ts";

/**
 * Checks that Expand all answers at once and draws what is far off screen in the background.
 *
 * @param sample - The open sample.
 */
export async function checkExpandAll(sample: OpenedSample): Promise<void> {
  const { page, check, expected, isXml, out } = sample;
  const expandStarted = Date.now();
  await clickAction(page, ACTION.expandAll);
  const expandMs = Date.now() - expandStarted;
  const drawnAll = await page
    .waitForFunction(
      (s) => document.querySelector(`${s.tree} ${s.placeholder}`) === null,
      { polling: "mutation", timeout: 30_000 },
      SELECTOR,
    )
    .then(() => true)
    .catch(() => false);
  check("Expand all draws everything in the background", drawnAll);
  const drawAllMs = Date.now() - expandStarted;
  // Elements inside an xml:space="preserve" block are drawn inline, not as blocks of their own.
  const drawn = await page.evaluate(
    (s) =>
      document.querySelectorAll(`${s.tree} ${s.element}`).length +
      document.querySelectorAll(`${s.tree} ${s.verbatim} > ${s.openingLine} > ${s.tagName}`).length -
      document.querySelectorAll(`${s.tree} ${s.verbatim}`).length,
    SELECTOR,
  );
  const folded = await page.evaluate((s) => document.querySelectorAll(`${s.tree} ${s.folded}`).length, SELECTOR);
  // A YAML list item can hold the first key of its map on its line, so entries and blocks differ there.
  if (expected.ok && isXml) {
    check("Expand all draws every element", drawn === expected.entries, `${drawn} of ${expected.entries}`);
  }
  check("Expand all leaves nothing folded", folded === 0, `${folded} folded`);
  if (expandMs > 300) console.log(`    Expand all took ${expandMs} ms`);
  if (drawAllMs > 3000) console.log(`    Drawing everything after Expand all took ${drawAllMs} ms`);
  if (expected.ok && expected.entries < 400) await page.screenshot({ path: out("expanded.png"), fullPage: true });
}

/**
 * Checks that Collapse all folds the top level, and that Levels 2 unfolds exactly two levels.
 *
 * @param sample - The open sample.
 */
export async function checkLevels(sample: OpenedSample): Promise<void> {
  const { page, check } = sample;
  await clickAction(page, ACTION.collapseAll);
  check("Collapse all folds the top level", (await countVisible(page, `${SELECTOR.tree} ${SELECTOR.children}`)) === 0);
  await clickAction(page, levelAction(2));
  const twoLevels = await page.evaluate(
    (s) =>
      Array.from(document.querySelectorAll(`${s.tree} ${s.element}:not(${s.leaf})`)).every((block) => {
        let depth = 0;
        let parent = block.parentElement?.closest(s.element);
        while (parent) {
          depth++;
          parent = parent.parentElement?.closest(s.element);
        }
        return block.classList.contains(s.folded.slice(1)) === depth >= 2;
      }),
    SELECTOR,
  );
  check("Levels 2 unfolds exactly two levels", twoLevels);
}
