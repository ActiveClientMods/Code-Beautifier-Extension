/**
 * What resting the pointer on a sample shows.
 *
 * @packageDocumentation
 */
import { SELECTOR } from "../page.ts";
import type { OpenedSample } from "./opened-sample.ts";

/**
 * Checks that hovering an element on one line keeps its parent's tags and guide lit.
 *
 * @param sample - The open sample.
 */
export async function checkHoverScope(sample: OpenedSample): Promise<void> {
  const { page, check } = sample;
  const hoverScope = await page.evaluate((s) => {
    const leafLine = document.querySelector<HTMLElement>(`${s.tree} ${s.children} > ${s.leaf} > ${s.openingLine}`);
    if (!leafLine) return null;
    leafLine.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
    const parent = leafLine.closest(s.children)?.parentElement;
    if (!parent) return null;
    const lit = parent.classList.contains(s.hoverScope.slice(1));
    document.querySelector(s.tree)?.dispatchEvent(new MouseEvent("mouseleave"));
    return lit && !parent.classList.contains(s.hoverScope.slice(1));
  }, SELECTOR);
  if (hoverScope !== null) check("hovering a one-line child keeps its parent lit", hoverScope);
}

/**
 * Checks that resting the pointer on a prefix shows the namespace it stands for.
 *
 * @param sample - The open sample.
 */
export async function checkPrefixHint(sample: OpenedSample): Promise<void> {
  const { page, check } = sample;
  await page.evaluate(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  });
  await page.hover(`${SELECTOR.tree} ${SELECTOR.prefix}`);
  const hint = await page.$eval(SELECTOR.tokenHint, (element) => ({
    text: element.textContent,
    shown: !(element as HTMLElement).hidden && element.getBoundingClientRect().height > 0,
  }));
  check("a prefix shows its namespace", hint.shown && /^xmlns:\w+="urn:oasis:/.test(hint.text), hint.text);
  await page.mouse.move(5, 300);
  const hidden = await page.$eval(SELECTOR.tokenHint, (element) => (element as HTMLElement).hidden === true);
  check("the namespace hint hides when the pointer leaves", hidden);
}
