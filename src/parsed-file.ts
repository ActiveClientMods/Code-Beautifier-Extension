import { isElement, XHTML_NAMESPACE } from "./xml/nodes"

/** A place in a file. Lines and columns are counted from 1. */
export interface TextPosition {
  line: number
  column: number
}

/** Where and why Edge stopped reading a file that is not well-formed. */
export interface ParseError {
  message: string
  /** Missing when Edge's message has no position. */
  position?: TextPosition
}

/** The XML of the opened file, as Edge parsed it. */
export interface ParsedFile {
  /** The top-level nodes: processing instructions, comments, the doctype and the root element. */
  nodes: Node[]
  /** The exact text of the file. Only known for files Edge shows as plain text. */
  rawText: string | null
  /** The `<?xml ...?>` declaration, or an empty string if the file has none. */
  declaration: string
  /** Why reading stopped, or null if the file is well-formed. */
  error: ParseError | null
}

const VIEWER_SOURCE_ID = "webkit-xml-viewer-source-xml"
const DECLARATION_PATTERN = /^\uFEFF?\s*(<\?xml\s[^?]*\?>)/
const POSITION_PATTERN = /line (\d+) at column (\d+):\s*([\s\S]*)/

/**
 * Takes the XML that Edge has already parsed out of the page and empties the page.
 *
 * @remarks
 * Edge's built-in viewer moves the parsed nodes into a hidden element. Files the viewer
 * skips (broken ones, or ones containing XHTML or SVG) keep their nodes in the document.
 * Files Edge shows as plain text are parsed here instead.
 */
export function takeParsedFile(): ParsedFile {
  const file = document.contentType === "text/plain" ? parsePlainText() : takeFromViewer()
  const error = takeParseError(file.nodes)
  if (error) file.nodes = file.nodes.filter((node) => !isErrorPageWrapper(node))
  return { ...file, error }
}

/** Only happens for file types that Edge does not treat as XML, if they are added to manifest.json. */
function parsePlainText(): Omit<ParsedFile, "error"> {
  const rawText = document.body.textContent
  const parsed = new DOMParser().parseFromString(rawText, "application/xml")
  const declaration = DECLARATION_PATTERN.exec(rawText)?.[1] ?? ""
  document.replaceChildren()
  return { nodes: Array.from(parsed.childNodes), rawText, declaration }
}

function takeFromViewer(): Omit<ParsedFile, "error"> {
  const holder = document.getElementById(VIEWER_SOURCE_ID) ?? document
  const nodes = Array.from(holder.childNodes)
  document.replaceChildren()
  // With all children removed, the document serializes to its declaration alone.
  const declaration = new XMLSerializer().serializeToString(document)
  return { nodes, rawText: null, declaration }
}

/**
 * Removes the `<parsererror>` elements Edge adds to a file that is not well-formed
 * and returns the first one's message.
 */
function takeParseError(nodes: readonly Node[]): ParseError | null {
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
  return error
}

function parseErrorMessage(text: string): ParseError {
  const match = POSITION_PATTERN.exec(text)
  if (!match) return { message: text }
  return {
    message: (match[3] ?? "").trim(),
    position: { line: Number(match[1]), column: Number(match[2]) },
  }
}

/** When nothing could be read, Edge puts its error message in an `<html><body>` page of its own. */
function isErrorPageWrapper(node: Node): boolean {
  return (
    isElement(node) &&
    node.namespaceURI === XHTML_NAMESPACE &&
    node.localName === "html" &&
    !node.querySelector("body > *")
  )
}
