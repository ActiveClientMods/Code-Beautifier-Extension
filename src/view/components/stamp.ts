/**
 * The stamp: facts in ruled cells, a small label over each value, like the receipt stamp on a
 * checked invoice. The toolbar of a file, the toolbar of a comparison and the header of the
 * settings page each start with one.
 *
 * @packageDocumentation
 */
import { getLocale } from "../../paraglide/runtime";
import { CLASS } from "../classes";
import { createElement } from "../dom";

/** One cell of a stamp: what the fact is called, and the element that holds its value. */
export type StampFact = readonly [label: string, value: HTMLElement];

/**
 * Creates a stamp. It is a description list, so screen readers read each label with its value.
 *
 * @param facts - The cells, from left to right.
 * @returns The stamp.
 */
export function createStamp(facts: readonly StampFact[]): HTMLDListElement {
  const stamp = createElement("dl", CLASS.stamp);
  for (const [label, value] of facts) {
    const cell = createElement("div", CLASS.stampCell);
    cell.append(createElement("dt", CLASS.stampLabel, label), value);
    stamp.appendChild(cell);
  }
  return stamp;
}

/**
 * Creates the element that holds the value of a cell.
 *
 * @param className - The class that tells the value apart, such as the one of the file name.
 * @param text - The value, or nothing for one that is filled in later.
 * @returns The value.
 */
export function createStampValue(className: string, text?: string): HTMLElement {
  return createElement("dd", [CLASS.stampValue, className], text);
}

/**
 * Writes a whole number the way the language of the page does, such as 4,243 in English.
 *
 * @param count - The number.
 * @returns The number as text.
 */
export function formatCount(count: number): string {
  return new Intl.NumberFormat(getLocale()).format(count);
}
