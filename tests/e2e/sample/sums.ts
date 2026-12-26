/**
 * The sums of e-invoices: the cell in the toolbar, the note about wrong ones and the way to them.
 *
 * @packageDocumentation
 */
import { ACTION_SELECTOR, SELECTOR } from "../page.ts";
import type { OpenedSample } from "./opened-sample.ts";

/** What the view says about the sums of an e-invoice. */
interface SumsLookup {
  /** The text in the toolbar. */
  readonly cell: string;
  /** The rules of the wrong sums. */
  readonly rules: readonly string[];
  /** How many lines are pointed out as unusual. */
  readonly hints: number;
}

const CORRECT: SumsLookup = { cell: "Add up", rules: [], hints: 0 };

/** The e-invoices among the samples. The others must say nothing about sums. */
const SUMS: Partial<Record<string, SumsLookup>> = {
  "einvoice-ubl-simple.xml": CORRECT,
  "einvoice-xrechnung-ubl-large.xml": CORRECT,
  "zugferd-en16931.xml": CORRECT,
  "zugferd-extended.xml": CORRECT,
  "einvoice-wrong-sums.xml": { cell: "3 wrong", rules: ["BR-CO-17", "BR-CO-15", "BR-CO-16"], hints: 1 },
};

/**
 * Checks what the view says about the sums, and that a wrong one leads to its element.
 *
 * @param sample - The open sample.
 */
export async function checkSums(sample: OpenedSample): Promise<void> {
  const { page, file, check } = sample;
  const shown = await page.evaluate(
    (s) => ({
      cell: document.querySelector(s.sums)?.textContent ?? "",
      rules: [...document.querySelectorAll(s.sumsRule)].map((rule) => rule.textContent),
      hints: document.querySelectorAll(`${s.sumsHint} li`).length,
    }),
    SELECTOR,
  );
  const expected = SUMS[file] ?? { cell: "", rules: [], hints: 0 };
  check(
    "the sums of an e-invoice are checked, and nothing else",
    JSON.stringify(shown) === JSON.stringify(expected),
    JSON.stringify(shown),
  );
  if (expected.rules.length === 0) return;

  await page.click(`${SELECTOR.sumsNote} li:last-child ${ACTION_SELECTOR.goToSum}`);
  const selected = await page.evaluate((s) => {
    const element = document.querySelector(s.selected);
    const box = element?.getBoundingClientRect();
    return { text: element?.textContent ?? "", isVisible: !!box && box.top >= 0 && box.bottom <= innerHeight };
  }, SELECTOR);
  check(
    "a wrong sum leads to its element",
    selected.isVisible && selected.text.includes("cbc:PayableAmount"),
    selected.text.slice(0, 80),
  );
  await page.evaluate(() => {
    scrollTo(0, 0);
  });
}
