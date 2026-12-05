import { describe, expect, test } from "bun:test"
import { extractParseError, parseErrorMessage } from "../../src/document/parse-error.ts"
import { XHTML_NAMESPACE } from "../../src/xml/nodes.ts"
import { parseXml } from "./xml.ts"

const REPORT = "error on line 14 at column 1: Extra content at the end of the document\n"

/**
 * Builds the error report Chromium puts into a document that is not well-formed.
 *
 * @param message - The text of the report.
 * @returns The `parsererror` element.
 */
function errorReport(message: string): Element {
  const report = document.createElementNS(XHTML_NAMESPACE, "parsererror")
  const heading = report.appendChild(document.createElementNS(XHTML_NAMESPACE, "h3"))
  heading.textContent = "This page contains the following errors:"
  report.appendChild(document.createElementNS(XHTML_NAMESPACE, "div")).textContent = message
  return report
}

describe("parseErrorMessage", () => {
  test("reads the position and the message", () => {
    expect(parseErrorMessage(REPORT)).toEqual({
      message: "Extra content at the end of the document",
      position: { line: 14, column: 1 },
    })
  })

  test("keeps a message without a position as it is", () => {
    expect(parseErrorMessage("Document is empty")).toEqual({ message: "Document is empty" })
  })
})

describe("extractParseError", () => {
  test("finds no error in a well-formed document", () => {
    const root = parseXml("<a><b/></a>")
    expect(extractParseError([root])).toEqual({ nodes: [root], error: null })
  })

  test("takes the report out of the part that could be read", () => {
    // Built in the HTML document, because happy-dom does not find XHTML elements by namespace in XML documents
    const root = document.createElementNS(null, "events")
    root.append(document.createElementNS(null, "event"))
    root.prepend(errorReport(REPORT))
    const { nodes, error } = extractParseError([root])
    expect(error?.position).toEqual({ line: 14, column: 1 })
    expect(nodes).toEqual([root])
    expect(Array.from(root.children, (child) => child.localName)).toEqual(["event"])
  })

  test("drops the empty page around the report when nothing could be read", () => {
    const page = document.createElementNS(XHTML_NAMESPACE, "html")
    page.appendChild(document.createElementNS(XHTML_NAMESPACE, "body")).appendChild(errorReport(REPORT))
    const { nodes, error } = extractParseError([page])
    expect(error?.message).toBe("Extra content at the end of the document")
    expect(nodes).toEqual([])
  })
})
