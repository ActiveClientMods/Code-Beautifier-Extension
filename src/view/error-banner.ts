import type { ParsedFile, ParseError } from "../parsed-file"
import { CLASS } from "./classes"
import { createElement } from "./dom"

/**
 * Creates the banner that explains why a file is not well-formed.
 *
 * @param error - Where and why Edge stopped reading.
 * @param file - The file. When its text is known, the broken line is shown with a caret under the error.
 */
export function createErrorBanner(error: ParseError, file: ParsedFile): HTMLElement {
  const banner = createElement("div", CLASS.errorBanner)
  const where = error.position ? `Line ${error.position.line}, column ${error.position.column}: ` : ""
  banner.append(
    createElement("strong", undefined, "This file is not well-formed XML. "),
    createElement("span", undefined, where + error.message),
  )

  const excerpt = brokenLineExcerpt(error, file.rawText)
  if (excerpt) banner.appendChild(createElement("pre", undefined, excerpt))

  const note =
    file.nodes.length > 0
      ? "Edge stops reading at the first error, so only the part before it is shown below."
      : "Nothing before the error could be read."
  banner.appendChild(createElement("div", CLASS.errorNote, note))
  return banner
}

/** Returns the broken line with its number and a caret under the column, or null if the text is not known. */
function brokenLineExcerpt({ position }: ParseError, rawText: string | null): string | null {
  if (!position || rawText === null) return null
  const line = rawText.split(/\r\n?|\n/)[position.line - 1]
  if (line === undefined) return null
  const number = String(position.line)
  const gutter = " ".repeat(number.length)
  const caret = " ".repeat(Math.max(0, position.column - 1)) + "^"
  return `${number} | ${line}\n${gutter} | ${caret}`
}
