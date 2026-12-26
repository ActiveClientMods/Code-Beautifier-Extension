/**
 * The business terms of e-invoices: in the search box, in the status bar and as hints.
 *
 * @packageDocumentation
 */
import { SELECTOR } from "../page.ts";
import type { OpenedSample } from "./opened-sample.ts";

/** What is looked up in one e-invoice. */
interface TermLookup {
  /** The number of a term each line has, as it is typed. */
  readonly typed: string;
  /** How many lines the invoice has. */
  readonly count: number;
  /** What the status bar says about the term. */
  readonly meaning: string;
}

/** The e-invoices the terms are tried on, one in each format. */
export const TERM_LOOKUPS: Partial<Record<string, TermLookup>> = {
  "einvoice-ubl-simple.xml": { typed: "bt-131", count: 2, meaning: "BT-131 Invoice line net amount" },
  "zugferd-en16931.xml": { typed: "BT-131", count: 5, meaning: "BT-131 Invoice line net amount" },
};

/**
 * Checks that the number of a term finds its elements, that the status bar says what the found
 * one is, and that resting the pointer on its tag does too.
 *
 * @param sample - The open sample.
 * @param lookup - What to look up.
 */
export async function checkTerms(sample: OpenedSample, { typed, count, meaning }: TermLookup): Promise<void> {
  const { page, check } = sample;
  await page.click(SELECTOR.searchInput);
  await page.keyboard.down("Control");
  await page.keyboard.press("a");
  await page.keyboard.up("Control");
  await page.keyboard.type(typed);
  await page.keyboard.press("Enter");
  const found = await page.evaluate(
    (s) => ({
      counter: document.querySelector(s.searchCounter)?.textContent ?? "",
      meaning: document.querySelector(s.crumbMeaning)?.textContent ?? "",
    }),
    SELECTOR,
  );
  check("the number of a term finds it on every line", found.counter === `1 of ${count}`, found.counter);
  check("the status bar says which term is selected", found.meaning === meaning, found.meaning);

  await page.hover(`${SELECTOR.selected} ${SELECTOR.tagName}`);
  const hint = await page.$eval(SELECTOR.tokenHint, (element) => ({
    text: element.textContent,
    shown: !(element as HTMLElement).hidden && element.getBoundingClientRect().height > 0,
  }));
  check("a tag shows its term", hint.shown && hint.text === meaning, hint.text);
  await page.mouse.move(5, 300);
  await page.click(SELECTOR.searchInput);
  await page.keyboard.press("Escape");
}
