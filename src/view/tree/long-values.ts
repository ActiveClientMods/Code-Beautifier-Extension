import type { Settings } from "../../settings"
import { CLASS } from "../classes"
import { appendSpan, createElement } from "../dom"
import { pluralize } from "../plural"

/** The settings that decide which values are shortened and how much of them is shown. */
export type LongValueSettings = Pick<Settings, "longValueLength" | "longValuePreview">

/** The part of each shortened value that is not shown yet, by the badge that stands for it. */
const hiddenTexts = new WeakMap<Element, string>()

/**
 * Appends a value or a text as a `span`, shortened if it is long.
 *
 * @remarks
 * A long value, such as an attachment embedded as base64, would bury the rest of the file and
 * make the lines very wide. So only its start is drawn, followed by a badge that tells how much
 * is left and shows the rest when clicked. Copy writes from the document, not from the view, so
 * it always gets the whole value.
 *
 * @param parent - The element to append to.
 * @param text - The text, already escaped.
 * @param className - The classes of the text's `span`.
 * @param settings - From how many characters on a value is shortened, and how much of it is shown.
 */
export function appendValue(
  parent: Element,
  text: string,
  className: string | readonly string[] | undefined,
  settings: LongValueSettings,
): void {
  if (text.length <= settings.longValueLength) {
    appendSpan(parent, text, className)
    return
  }
  let cut = settings.longValuePreview
  if (isHighSurrogate(text.charCodeAt(cut - 1))) cut--
  appendSpan(parent, text.slice(0, cut), className)
  const rest = text.slice(cut)
  const badge = parent.appendChild(createElement("button", CLASS.more, `… ${sizeLabel(rest.length)}`))
  badge.type = "button"
  badge.title = `Show the remaining ${pluralize(rest.length, "character")}`
  hiddenTexts.set(badge, rest)
}

/**
 * Returns the part of a shortened value that a badge stands for.
 *
 * @param badge - The badge.
 * @returns The hidden text, or undefined if the element is not a badge of a shortened value.
 */
export function hiddenTextOf(badge: Element): string | undefined {
  return hiddenTexts.get(badge)
}

/**
 * Shows the rest of a shortened value in place of its badge.
 *
 * @param badge - The badge.
 */
export function expandLongValue(badge: Element): void {
  const rest = hiddenTexts.get(badge)
  const shown = badge.previousElementSibling
  if (rest === undefined || !shown) return
  shown.append(rest)
  badge.remove()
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
