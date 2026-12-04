import { isElement, XHTML_NS } from "./xml"

export interface ParseError {
  line?: number
  col?: number
  text: string
}

export interface Source {
  /** Top-level nodes of the document: PIs, comments and the root element. */
  nodes: Node[]
  /** Exact file text. Only available for files Edge shows as plain text. */
  raw: string | null
  /** The `<?xml ...?>` declaration, if the file has one. */
  decl: string
  error: ParseError | null
}

/** Takes the XML that Edge has already parsed and empties the page. */
export function readSource(): Source {
  let nodes: Node[]
  let raw: string | null = null
  let decl = ""

  if (document.contentType === "text/plain") {
    // Only happens for non-XML file types added to manifest.json, such as *.config.
    raw = document.body?.textContent ?? ""
    nodes = Array.from(new DOMParser().parseFromString(raw, "application/xml").childNodes)
    decl = raw.match(/^﻿?\s*(<\?xml\s[^?]*\?>)/)?.[1] ?? ""
    document.replaceChildren()
  } else {
    // Edge's own viewer moves the parsed XML into this hidden element. Files it
    // does not handle (broken ones, or ones with XHTML or SVG inside) stay as they are.
    const holder = document.getElementById("webkit-xml-viewer-source-xml")
    nodes = Array.from((holder ?? document).childNodes)
    document.replaceChildren()
    // An empty XML document serializes to just its declaration.
    decl = new XMLSerializer().serializeToString(document)
  }

  const error = takeParseError(nodes)
  if (error) {
    // When nothing was readable, Edge wraps its message in <html><body>: drop that wrapper.
    nodes = nodes.filter(
      (n) => !(isElement(n) && n.namespaceURI === XHTML_NS && n.localName === "html" && !n.querySelector("body > *")),
    )
  }
  return { nodes, raw, decl, error }
}

/**
 * When the XML is not well-formed, Edge inserts a <parsererror> element and keeps
 * only what it read before the error. This removes it and returns its message.
 */
function takeParseError(nodes: Node[]): ParseError | null {
  let error: ParseError | null = null
  for (const node of nodes) {
    if (!isElement(node)) continue
    const found =
      node.localName === "parsererror" ? [node] : Array.from(node.getElementsByTagNameNS(XHTML_NS, "parsererror"))
    for (const element of found) {
      if (!error) {
        const text = (element.querySelector("div") ?? element).textContent?.trim() ?? ""
        const m = text.match(/line (\d+) at column (\d+):\s*([\s\S]*)/)
        error = m ? { line: Number(m[1]), col: Number(m[2]), text: (m[3] ?? "").trim() } : { text }
      }
      element.remove()
    }
  }
  return error
}
