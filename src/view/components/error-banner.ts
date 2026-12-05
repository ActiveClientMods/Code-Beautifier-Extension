import type { ParseError } from "../../document/parse-error"
import type { XmlDocument } from "../../document/xml-document"
import { CLASS } from "../classes"
import { createButton, createElement } from "../dom"
import { createIcon } from "../icons"

/**
 * Creates the banner that explains why a file is not well-formed.
 *
 * @param error - Where and why the browser stopped reading.
 * @param xml - The document. When its text is known, the broken line is shown with a caret under the error.
 * @param onJump - Called by the banner's button, which jumps to where reading stopped.
 * @returns The banner.
 */
export function createErrorBanner(error: ParseError, xml: XmlDocument, onJump: () => void): HTMLElement {
  const banner = createElement("div", CLASS.errorBanner)
  banner.setAttribute("role", "alert")

  const title = createElement("div", CLASS.errorTitle)
  title.append(createIcon("alert"), createElement("strong", undefined, "This file is not well-formed XML"))

  const where = error.position ? `Line ${error.position.line}, column ${error.position.column}: ` : ""
  banner.append(title, createElement("p", CLASS.errorMessage, where + error.message))

  const excerpt = brokenLineExcerpt(error, xml.rawText)
  if (excerpt) banner.appendChild(createElement("pre", CLASS.errorExcerpt, excerpt))

  const note =
    xml.nodes.length > 0
      ? "The browser stops reading at the first error, so only the part before it is shown below."
      : "Nothing before the error could be read."
  banner.appendChild(createElement("p", CLASS.errorNote, note))
  if (xml.nodes.length > 0) {
    banner.appendChild(
      createButton({
        label: "Jump to where reading stopped",
        action: "jump-to-error",
        variant: "outline",
        onClick: onJump,
      }),
    )
  }
  return banner
}

/**
 * Returns the broken line with its number and a caret under the column.
 *
 * @param error - Where reading stopped.
 * @param rawText - The text of the file, if it is known.
 * @returns The excerpt, or null if the text or the position is not known.
 */
function brokenLineExcerpt({ position }: ParseError, rawText: string | null): string | null {
  if (!position || rawText === null) return null
  const line = rawText.split(/\r\n?|\n/)[position.line - 1]
  if (line === undefined) return null
  const number = String(position.line)
  const gutter = " ".repeat(number.length)
  const caret = " ".repeat(Math.max(0, position.column - 1)) + "^"
  return `${number} | ${line}\n${gutter} | ${caret}`
}
