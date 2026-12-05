import { isElement, XHTML_NAMESPACE } from "../xml/nodes"

/** A place in a file. Lines and columns are counted from 1. */
export interface TextPosition {
  readonly line: number
  readonly column: number
}

/** Where and why the browser stopped reading a file that is not well-formed. */
export interface ParseError {
  readonly message: string
  /** Missing when the browser's message has no position. */
  readonly position?: TextPosition
}

/** The nodes of a file once the browser's error reports are taken out, and the first report. */
export interface ExtractedError {
  readonly nodes: Node[]
  /** Why reading stopped, or null if the file is well-formed. */
  readonly error: ParseError | null
}

const POSITION_PATTERN = /line (\d+) at column (\d+):\s*([\s\S]*)/

/**
 * Removes the `<parsererror>` elements Chromium adds to a file that is not well-formed
 * and returns the first one's message.
 *
 * @remarks
 * When nothing could be read, Chromium puts its report into an `<html><body>` page of its
 * own. That empty page is dropped from the nodes too.
 *
 * @param nodes - The top-level nodes the browser parsed.
 * @returns The nodes without error reports, and the error.
 */
export function extractParseError(nodes: readonly Node[]): ExtractedError {
  let error: ParseError | null = null
  for (const node of nodes.filter(isElement)) {
    const reports =
      node.localName === "parsererror"
        ? [node]
        : Array.from(node.getElementsByTagNameNS(XHTML_NAMESPACE, "parsererror"))
    for (const report of reports) {
      error ??= parseErrorMessage((report.querySelector("div") ?? report).textContent.trim())
      report.remove()
    }
  }
  return { nodes: error ? nodes.filter((node) => !isErrorPageWrapper(node)) : [...nodes], error }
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
