/**
 * Copy XPath or Copy path, and pasting a path into the search box.
 *
 * @packageDocumentation
 */
import { clickAction, copyToClipboard, SELECTOR } from "../page.ts";
import type { OpenedSample } from "./opened-sample.ts";
import { ACTION } from "../../../src/view/actions.ts";

/**
 * Checks that Copy XPath or Copy path points at the matched entry, and that pasting it into the
 * search box with everything folded goes back to it.
 *
 * @param sample - The open sample.
 */
export async function checkCopyPath(sample: OpenedSample): Promise<void> {
  const { page, check, format, raw, isXml } = sample;
  const selectedName = await page.evaluate((s) => {
    const line = document.querySelector<HTMLElement>(`${s.currentMatch}${s.openingLine}`);
    if (!line) return null;
    line.click();
    if (!line.parentElement?.classList.contains(s.selected.slice(1))) line.click();
    const opening = document.querySelector(`${s.selected} > ${s.openingLine}`);
    const prefix = opening?.querySelector(`:scope > ${s.prefix}`)?.textContent ?? "";
    return prefix + (opening?.querySelector(`:scope > ${s.tagName}`)?.textContent ?? "");
  }, SELECTOR);
  if (selectedName === null) return;
  const xpath = await copyToClipboard(page, "copy-path");
  const target = await format.resolvePath(raw, xpath);
  if (isXml) {
    check("Copy XPath points at exactly one element", target.count === 1, `${xpath} matched ${target.count}`);
    check("Copy XPath points at the selected element", target.name === selectedName, `${xpath}: ${target.name}`);
  } else {
    check("Copy path points at an entry", target.count >= 1, `${xpath} matched ${target.count}`);
  }

  // Paste that XPath into the search box with everything folded: Enter goes back to the element
  await page.keyboard.press("Escape");
  await clickAction(page, ACTION.collapseAll);
  await page.click(SELECTOR.searchInput);
  await page.keyboard.down("Control");
  await page.keyboard.press("a");
  await page.keyboard.press("v");
  await page.keyboard.up("Control");
  const beforeEnter = await page.evaluate(
    (s) => ({
      value: document.querySelector<HTMLInputElement>(s.searchInput)?.value ?? "",
      counter: document.querySelector(s.searchCounter)?.textContent ?? "",
    }),
    SELECTOR,
  );
  check(
    "a pasted path waits for Enter",
    beforeEnter.value === xpath && beforeEnter.counter === "",
    JSON.stringify(beforeEnter),
  );
  await page.keyboard.press("Enter");
  const pasted = await page.evaluate(
    (s) => ({
      counter: document.querySelector(s.searchCounter)?.textContent ?? "",
      visible: (document.querySelector<HTMLElement>(`${s.selected} > ${s.openingLine}`)?.offsetParent ?? null) !== null,
    }),
    SELECTOR,
  );
  check("a pasted path is found", pasted.counter === "Found", pasted.counter);
  check("a pasted path selects and shows its element", pasted.visible);
  const again = await copyToClipboard(page, "copy-path");
  check("a pasted path selects the same element", again === xpath, `${xpath} became ${again}`);
  await page.click(SELECTOR.searchInput);
  await page.keyboard.down("Control");
  await page.keyboard.press("a");
  await page.keyboard.up("Control");
  await page.keyboard.type(format.missingPath);
  await page.keyboard.press("Enter");
  const missing = await page.evaluate((s) => document.querySelector(s.searchCounter)?.textContent ?? "", SELECTOR);
  check("a path that matches nothing says so", missing === "Not found", missing);
}
