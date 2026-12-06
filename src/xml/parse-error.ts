import type { ParseError } from "../language/language"
import { FIREFOX_ERROR_NAMESPACE, isElement, XHTML_NAMESPACE } from "./nodes"

/** The nodes of a file once the browser's error reports are taken out, and the first report. */
export interface ExtractedError {
  readonly nodes: Node[]
  /** Why reading stopped, or null if the file is well-formed. */
  readonly error: ParseError | null
}

const POSITION_PATTERN = /line (\d+) at column (\d+):\s*([\s\S]*)/

/**
 * A Firefox report: the message after a label on the first line, the file on the second, and
 * the line and column as the two numbers of the third. Firefox translates the labels, so only
 * the shape is matched.
 */
const FIREFOX_REPORT_PATTERN = /^[^:\n]*:\s*(.*)\n[^\n]*\n\D*(\d+)\D+(\d+)/

/**
 * Removes the `<parsererror>` elements a browser adds to a file that is not well-formed
 * and returns the first one's message.
 *
 * @remarks
 * When nothing could be read, Chromium puts its report into an `<html><body>` page of its
 * own. That empty page is dropped from the nodes too. Firefox gives its report alone, in
 * place of the whole document.
 *
 * @param nodes - The top-level nodes the browser parsed.
 * @returns The nodes without error reports, and the error.
 */
export function extractParseError(nodes: readonly Node[]): ExtractedError {
  let error: ParseError | null = null
  const isReport = (node: Node): boolean => isElement(node) && node.localName === "parsererror"
  for (const node of nodes.filter(isElement)) {
    const reports = isReport(node) ? [node] : Array.from(node.getElementsByTagNameNS(XHTML_NAMESPACE, "parsererror"))
    for (const report of reports) {
      error ??=
        report.namespaceURI === FIREFOX_ERROR_NAMESPACE
          ? parseFirefoxReport(report.firstChild?.textContent ?? "")
          : parseErrorMessage((report.querySelector("div") ?? report).textContent.trim())
      report.remove()
    }
  }
  return { nodes: error ? nodes.filter((node) => !isReport(node) && !isErrorPageWrapper(node)) : [...nodes], error }
}

/**
 * Reads the position and the message out of the text of a Chromium error report.
 *
 * @param text - The report's text, such as `error on line 5 at column 3: Opening and ending tag mismatch`.
 * @returns The message, with its position when the text has one.
 */
export function parseErrorMessage(text: string): ParseError {
  const match = POSITION_PATTERN.exec(text)
  if (!match) return { message: text }
  return {
    message: (match[3] ?? "").trim(),
    position: { line: Number(match[1]), column: Number(match[2]) },
  }
}

/**
 * Reads the position and the message out of the text of a Firefox error report.
 *
 * @param text - The report's text without the broken line, such as
 *   `XML Parsing Error: mismatched tag. Expected: </b>.\nLocation: file:///C:/a.xml\nLine Number 3, Column 3:`.
 * @returns The message, with its position when the text has one.
 */
export function parseFirefoxReport(text: string): ParseError {
  const match = FIREFOX_REPORT_PATTERN.exec(text.trim())
  if (!match) return { message: text.trim() }
  return {
    message: (match[1] ?? "").trim(),
    position: { line: Number(match[2]), column: Number(match[3]) },
  }
}

/**
 * Returns whether a node is the empty page Chromium shows its error in when nothing could be read.
 *
 * @param node - A top-level node.
 * @returns Whether it is that page.
 */
function isErrorPageWrapper(node: Node): boolean {
  return (
    isElement(node) &&
    node.namespaceURI === XHTML_NAMESPACE &&
    node.localName === "html" &&
    !node.querySelector("body > *")
  )
}
