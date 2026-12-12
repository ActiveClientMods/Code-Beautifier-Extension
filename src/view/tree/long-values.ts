import type { Settings } from "../../settings/settings";
import { CLASS } from "../classes";
import { createElement } from "../dom";
import { m } from "../../paraglide/messages";

/** The settings that decide which values are shortened and how much of them is shown. */
export type LongValueSettings = Pick<Settings, "longValueLength" | "longValuePreview">;

/** A long value split into the start that is shown and the rest behind a badge. */
export interface ShortenedValue {
  /** The start, which is empty while long values are hidden. */
  readonly shown: string;
  /** The rest, which the badge stands for. */
  readonly hidden: string;
}

/** What each badge stands for: the value it shortens and the classes of the rest. */
const shortenedValues = new WeakMap<Element, { readonly value: ShortenedValue; readonly className: Classes }>();

/** One class name, several, or none. */
type Classes = string | readonly string[] | undefined;

/**
 * Splits a value or a text if it is long.
 *
 * @remarks
 * A long value, such as an attachment embedded as base64, would bury the rest of the file and
 * make the lines very wide. So only its start is drawn, followed by a badge that tells how much
 * is left and shows the rest when clicked. While long values are hidden, not even the start is
 * drawn, only the badge. Copy writes from the document, not from the view, so it always gets
 * the whole value.
 *
 * @param text - The text, already escaped.
 * @param settings - From how many characters on a value is shortened, and how much of it is shown.
 * @param hide - Whether none of it is shown, only the badge.
 * @returns The two parts, or null if the text is short enough to show in full.
 */
export function shortenValue(text: string, settings: LongValueSettings, hide = false): ShortenedValue | null {
  if (text.length <= settings.longValueLength) return null;
  let cut = hide ? 0 : settings.longValuePreview;
  if (cut > 0 && isHighSurrogate(text.charCodeAt(cut - 1))) cut--;
  return { shown: text.slice(0, cut), hidden: text.slice(cut) };
}

/**
 * Appends the badge that stands for the rest of a shortened value. It tells how much is left
 * after the shown start, or how much is hidden when nothing is shown.
 *
 * @param parent - Where the badge goes, after the shown part.
 * @param value - The shortened value.
 * @param className - The classes the rest is drawn with once it is shown.
 * @returns The badge.
 */
export function appendMoreBadge(parent: Node, value: ShortenedValue, className: Classes): HTMLButtonElement {
  const count = value.hidden.length;
  const isHidden = value.shown === "";
  const label = isHidden ? hiddenSizeLabel(count) : sizeLabel(count);
  const badge = parent.appendChild(createElement("button", CLASS.more, `… ${label}`));
  badge.type = "button";
  badge.title = isHidden ? m.showHidden({ count }) : m.showRemaining({ count });
  shortenedValues.set(badge, { value, className });
  return badge;
}

/**
 * Returns the value a badge shortens.
 *
 * @param badge - The badge.
 * @returns Its shown and its hidden part, or undefined if the element is not a badge of a
 *   shortened value.
 */
export function shortenedValueOf(badge: Element): ShortenedValue | undefined {
  return shortenedValues.get(badge)?.value;
}

/**
 * Shows the rest of a shortened value in place of its badge.
 *
 * @param badge - The badge.
 */
export function expandLongValue(badge: Element): void {
  const shortened = shortenedValues.get(badge);
  if (shortened) badge.replaceWith(createElement("span", shortened.className, shortened.value.hidden));
}

/**
 * Tells whether a UTF-16 code unit is the first half of a surrogate pair, which must not be
 * separated from the second half.
 *
 * @param code - The code unit.
 * @returns Whether it is a high surrogate.
 */
function isHighSurrogate(code: number): boolean {
  return code >= 0xd800 && code <= 0xdbff;
}

/**
 * Describes how much of a value is left after its start.
 *
 * @param count - The number of characters not shown.
 * @returns For example "3,980 more characters", "52 KB more" or "1.4 MB more".
 */
function sizeLabel(count: number): string {
  if (count < 10_000) return m.moreCharacters({ count });
  if (count < 1_000_000) return m.moreKilobytes({ size: count / 1000 });
  return m.moreMegabytes({ size: count / 1_000_000 });
}

/**
 * Describes how long a value is that is hidden as a whole.
 *
 * @param count - The number of hidden characters.
 * @returns For example "3,980 characters hidden", "52 KB hidden" or "1.4 MB hidden".
 */
function hiddenSizeLabel(count: number): string {
  if (count < 10_000) return m.hiddenCharacters({ count });
  if (count < 1_000_000) return m.hiddenKilobytes({ size: count / 1000 });
  return m.hiddenMegabytes({ size: count / 1_000_000 });
}
