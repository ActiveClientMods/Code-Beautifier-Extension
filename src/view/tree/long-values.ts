import type { Settings } from "../../settings"
import { CLASS } from "../classes"
import { createElement } from "../dom"
import { pluralize } from "../plural"

/** The settings that decide which values are shortened and how much of them is shown. */
export type LongValueSettings = Pick<Settings, "longValueLength" | "longValuePreview">

/** A long value split into the start that is shown and the rest behind a badge. */
export interface ShortenedValue {
  readonly shown: string
  readonly hidden: string
}

/** The part of each shortened value that is not shown yet, by the badge that stands for it. */
const hiddenTexts = new WeakMap<Element, { readonly text: string; readonly className: Classes }>()

/** One class name, several, or none. */
type Classes = string | readonly string[] | undefined

/**
 * Splits a value or a text if it is long.
 *
 * @remarks
 * A long value, such as an attachment embedded as base64, would bury the rest of the file and
 * make the lines very wide. So only its start is drawn, followed by a badge that tells how much
 * is left and shows the rest when clicked. Copy writes from the document, not from the view, so
 * it always gets the whole value.
 *
 * @param text - The text, already escaped.
 * @param settings - From how many characters on a value is shortened, and how much of it is shown.
 * @returns The two parts, or null if the text is short enough to show in full.
 */
export function shortenValue(text: string, settings: LongValueSettings): ShortenedValue | null {
  if (text.length <= settings.longValueLength) return null
  let cut = settings.longValuePreview
  if (isHighSurrogate(text.charCodeAt(cut - 1))) cut--
  return { shown: text.slice(0, cut), hidden: text.slice(cut) }
}

/**
 * Appends the badge that stands for the rest of a shortened value.
 *
 * @param parent - The element to append to, after the shown part.
 * @param hidden - The rest of the value.
 * @param className - The classes the rest is drawn with once it is shown.
 */
export function appendMoreBadge(parent: Element, hidden: string, className: Classes): void {
  const badge = parent.appendChild(createElement("button", CLASS.more, `… ${sizeLabel(hidden.length)}`))
  badge.type = "button"
  badge.title = `Show the remaining ${pluralize(hidden.length, "character")}`
  hiddenTexts.set(badge, { text: hidden, className })
}

/**
 * Returns the part of a shortened value that a badge stands for.
 *
 * @param badge - The badge.
 * @returns The hidden text, or undefined if the element is not a badge of a shortened value.
 */
export function hiddenTextOf(badge: Element): string | undefined {
  return hiddenTexts.get(badge)?.text
}

/**
 * Shows the rest of a shortened value in place of its badge.
 *
 * @param badge - The badge.
 */
export function expandLongValue(badge: Element): void {
  const hidden = hiddenTexts.get(badge)
  if (hidden) badge.replaceWith(createElement("span", hidden.className, hidden.text))
}

/**
 * Tells whether a UTF-16 code unit is the first half of a surrogate pair, which must not be
 * separated from the second half.
 *
 * @param code - The code unit.
 * @returns Whether it is a high surrogate.
 */
function isHighSurrogate(code: number): boolean {
  return code >= 0xd800 && code <= 0xdbff
}

/**
 * Describes how much of a value is hidden.
 *
 * @param count - The number of hidden characters.
 * @returns For example "3,980 more characters", "52 KB more" or "1.4 MB more".
 */
function sizeLabel(count: number): string {
  if (count < 10_000) return pluralize(count, "more character")
  if (count < 1_000_000) return `${Math.round(count / 1000).toString()} KB more`
  return `${(count / 1_000_000).toFixed(1)} MB more`
}
