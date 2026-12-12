/**
 * Long values: shortened behind a badge, and hidden with Hide long values.
 *
 * @packageDocumentation
 */
import { ACTION_SELECTOR, clickAction, SELECTOR, switchView } from "../page.ts";
import type { OpenedSample } from "./opened-sample.ts";
import { ACTION } from "../../../src/view/actions.ts";

/**
 * Clicks the first badge of a long value, which shows the rest. In the large e-invoice, checks the
 * badge, the embedded files and Hide long values.
 *
 * @param sample - The open sample.
 */
export async function checkLongValues(sample: OpenedSample): Promise<void> {
  const { page, check, file } = sample;
  const longValues = await page.evaluate(
    (s, a) => {
      const badge = document.querySelector<HTMLElement>(`${s.tree} ${s.more}`);
      const attachments = Array.from(document.querySelectorAll(`${s.tree} ${s.attachment}`), (box) => ({
        open: box.querySelector(a.openAttachment) !== null,
        save: box.querySelector(a.saveAttachment) !== null,
      }));
      if (!badge) return { badges: 0, attachments, expanded: false };
      const line = badge.closest(s.line);
      const hidden = Number(/[\d,]+/.exec(badge.title)?.[0].replace(/,/g, ""));
      const before = line?.textContent.length ?? 0;
      const label = badge.textContent.length;
      badge.click();
      const after = line?.textContent.length ?? 0;
      return { badges: 1, attachments, expanded: !badge.isConnected && after === before - label + hidden };
    },
    SELECTOR,
    ACTION_SELECTOR,
  );
  if (file !== "einvoice-xrechnung-ubl-large.xml") return;
  check("a long value is shortened", longValues.badges === 1);
  check("clicking its badge shows the rest", longValues.expanded);
  check(
    "embedded files can be opened and saved",
    longValues.attachments.length === 2 && longValues.attachments.every((a) => a.open && a.save),
    JSON.stringify(longValues.attachments),
  );
  await checkHidingLongValues(sample);
}

/**
 * Checks that Hide long values leaves only the badge, also in Source view, and that search still finds what it hides.
 *
 * @param sample - The open sample.
 */
async function checkHidingLongValues(sample: OpenedSample): Promise<void> {
  const { page, check } = sample;
  await clickAction(page, ACTION.hideLongValues);
  const hiding = await page.evaluate(
    (s, a) => {
      const badge = document.querySelector(`${s.tree} ${s.more}`);
      return {
        label: badge?.textContent ?? "",
        line: badge?.closest(s.line)?.textContent ?? "",
        pressed: document.querySelector(a.hideLongValues)?.getAttribute("aria-pressed") ?? "",
      };
    },
    SELECTOR,
    ACTION_SELECTOR,
  );
  check(
    "Hide long values shows only the badge",
    hiding.pressed === "true" && hiding.label.endsWith("hidden") && hiding.line.startsWith("… "),
    JSON.stringify(hiding),
  );
  await switchView(page, "source");
  const hiddenInSource = await page.evaluate(
    (s) => document.querySelectorAll(`${s.source} ${s.more}`).length,
    SELECTOR,
  );
  check("Source view hides the long line too", hiddenInSource === 1, String(hiddenInSource));
  await switchView(page, "formatted");
  const deepInValue = "aPZoZW52ZXJzdGVsbGJhciAgOTg3";
  await page.click(SELECTOR.searchInput);
  await page.keyboard.type(deepInValue);
  await page.keyboard.press("Enter");
  const foundHidden = await page.evaluate((s) => document.querySelector(s.currentMatch)?.textContent ?? "", SELECTOR);
  check("search shows a match inside a hidden value", foundHidden.includes(deepInValue));
  await page.keyboard.press("Escape");
  await clickAction(page, ACTION.hideLongValues);
  const shownAgain = await page.evaluate(
    (s) => document.querySelector(`${s.tree} ${s.more}`)?.textContent ?? "",
    SELECTOR,
  );
  check("switching it off shows the start again", shownAgain.includes(" more"), shownAgain);
}
