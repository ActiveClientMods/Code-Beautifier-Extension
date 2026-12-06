import { describe, expect, test } from "bun:test"
import { extractParseError, parseErrorMessage, parseFirefoxReport, readablePart } from "../../src/xml/parse-error.ts"
import { FIREFOX_ERROR_NAMESPACE, XHTML_NAMESPACE } from "../../src/xml/nodes.ts"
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

const FIREFOX_REPORT =
  "XML Parsing Error: mismatched tag. Expected: </retries>.\nLocation: file:///C:/samples/broken.xml\nLine Number 5, Column 17:"

/**
 * Builds the report Firefox gives instead of a document that is not well-formed.
 *
 * @param message - The text of the report, before the broken line.
 * @returns The `parsererror` element.
 */
function firefoxReport(message: string): Element {
  const report = document.createElementNS(FIREFOX_ERROR_NAMESPACE, "parsererror")
  report.append(message)
  report.appendChild(document.createElementNS(FIREFOX_ERROR_NAMESPACE, "sourcetext")).textContent =
    "    <retries>3</retry>\n----------------^"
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

  test("reads a report Firefox gives alone, in place of the document", () => {
    const { nodes, error } = extractParseError([firefoxReport(FIREFOX_REPORT)])
    expect(error).toEqual({
      message: "mismatched tag. Expected: </retries>.",
      position: { line: 5, column: 17 },
    })
    expect(nodes).toEqual([])
  })
})

describe("parseFirefoxReport", () => {
  test("reads the message and the position", () => {
    expect(parseFirefoxReport(FIREFOX_REPORT)).toEqual({
      message: "mismatched tag. Expected: </retries>.",
      position: { line: 5, column: 17 },
    })
  })

  test("reads a translated report by its shape", () => {
    const german =
      "XML-Verarbeitungsfehler: Nicht übereinstimmendes Tag.\nAdresse: file:///C:/a.xml\nZeile Nr. 5, Spalte 17:"
    expect(parseFirefoxReport(german)).toEqual({
      message: "Nicht übereinstimmendes Tag.",
      position: { line: 5, column: 17 },
    })
  })

  test("keeps a report of another shape as it is", () => {
    expect(parseFirefoxReport("Something went wrong")).toEqual({ message: "Something went wrong" })
  })
})

describe("readablePart", () => {
  test("closes the elements open before a broken closing tag", () => {
    const text = '<a>\n  <b x="1"/>\n  <c>3</d>\n</a>'
    expect(readablePart(text, { line: 3, column: 9 })).toBe('<a>\n  <b x="1"/>\n  <c>3</c></a>')
  })

  test("leaves out a tag the error is in", () => {
    expect(readablePart('<a><b x="1" x="2"/></a>', { line: 1, column: 13 })).toBe("<a></a>")
  })

  test("leaves out a reference the error is in", () => {
    expect(readablePart("<a>Tom & Jerry</a>", { line: 1, column: 9 })).toBe("<a>Tom </a>")
  })

  test("keeps a whole document followed by a second root", () => {
    expect(readablePart("<a><b/></a>\n<c/>", { line: 2, column: 1 })).toBe("<a><b/></a>\n")
  })

  test("skips markup in comments, CDATA and instructions", () => {
    const text = "<?xml version='1.0'?><a><!-- <x> --><![CDATA[<y>]]><?pi <z>?><b>oops"
    expect(readablePart(text, { line: 1, column: text.length + 1 })).toBe(`${text}</b></a>`)
  })

  test("is empty when the error comes before any markup", () => {
    expect(readablePart("oops<a/>", { line: 1, column: 1 })).toBe("")
  })
})
