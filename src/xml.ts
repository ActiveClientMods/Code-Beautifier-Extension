import { INLINE_MAX, WRAP_ATTRS_AT } from "./settings"

export const XHTML_NS = "http://www.w3.org/1999/xhtml"
const XML_NS = "http://www.w3.org/XML/1998/namespace"

export const isElement = (node: Node): node is Element => node.nodeType === Node.ELEMENT_NODE
export const isText = (node: Node): node is Text => node.nodeType === Node.TEXT_NODE
export const isCData = (node: Node): node is CDATASection => node.nodeType === Node.CDATA_SECTION_NODE
export const isComment = (node: Node): node is Comment => node.nodeType === Node.COMMENT_NODE
export const isPI = (node: Node): node is ProcessingInstruction => node.nodeType === Node.PROCESSING_INSTRUCTION_NODE
export const isDoctype = (node: Node): node is DocumentType => node.nodeType === Node.DOCUMENT_TYPE_NODE

const isTextLike = (node: Node): node is Text => isText(node) || isCData(node)
const isBlank = (node: Node) => isText(node) && !/\S/.test(node.data)

/** Child nodes without the whitespace-only text between tags. */
export const contentOf = (el: Element): Node[] => Array.from(el.childNodes).filter((node) => !isBlank(node))

export const isNamespaceDecl = (attr: Attr) => attr.name === "xmlns" || attr.name.startsWith("xmlns:")

export const escapeText = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

// Whitespace-preserving text must survive a round trip unchanged: ">" only needs
// escaping in "]]>", and a carriage return can only have come from &#13;.
export const escapeExact = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/]]>/g, "]]&gt;").replace(/\r/g, "&#13;")

export const escapeAttr = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/"/g, "&quot;")
    .replace(/\n/g, "&#10;")
    .replace(/\r/g, "&#13;")
    .replace(/\t/g, "&#9;")

/** xml:space="preserve" is inherited until an xml:space="default". */
export function preservesSpace(el: Element): boolean {
  let current: Node | null = el
  while (current && isElement(current)) {
    const value = current.getAttributeNS(XML_NS, "space")
    if (value === "preserve") return true
    if (value === "default") return false
    current = current.parentNode
  }
  return false
}

/**
 * How an element is drawn:
 * - empty: `<a/>`
 * - inline: `<a>short text</a>` on one line
 * - block: children on their own indented lines
 * - raw: whitespace-preserving content, kept exactly as it is
 */
export type Layout =
  | { kind: "empty" }
  | {
      kind: "inline"
      text: string
      cdata: boolean
      exact: boolean
    }
  | {
      kind: "block"
      children: Node[]
    }
  | { kind: "raw" }

const fitsOnOneLine = (text: string) => !/[\r\n]/.test(text) && text.length <= INLINE_MAX

export function layout(el: Element): Layout {
  const first = el.firstChild
  if (!first) return { kind: "empty" }

  if (preservesSpace(el)) {
    if (!first.nextSibling && isTextLike(first) && fitsOnOneLine(first.data)) {
      return { kind: "inline", text: first.data, cdata: isCData(first), exact: true }
    }
    return { kind: "raw" }
  }

  const children = contentOf(el)
  const only = children.length === 1 ? children[0] : undefined
  if (children.length === 0) return { kind: "inline", text: "", cdata: false, exact: false }
  if (only && isTextLike(only)) {
    const { data } = only
    const cdata = isCData(only)
    const text = cdata ? data : data.trim()
    if (fitsOnOneLine(text)) return { kind: "inline", text, cdata, exact: false }
  }
  return { kind: "block", children }
}

/**
 * Splits multi-line text or comments into lines and removes the indentation
 * they share. The first line is left out of that when it starts right after the tag.
 */
export function reindent(s: string): string[] {
  const normalized = s.replace(/\r\n?/g, "\n")
  const lines = normalized.split("\n")
  const skipFirst = !/^[ \t]*\n/.test(normalized)
  const indents = lines
    .filter((line, i) => (i > 0 || !skipFirst) && /\S/.test(line))
    .map((line) => line.length - line.trimStart().length)
  const cut = indents.length ? Math.min(...indents) : 0
  return lines.map((line, i) => (i === 0 && skipFirst ? line : line.slice(cut)))
}

/** Lines of a text node as shown and copied: reindented, without blank lines at either end. */
export function textLines(s: string): string[] {
  const lines = reindent(s).map((line) => line.trimEnd())
  while (lines.length && !lines[0]) lines.shift()
  while (lines.length && !lines[lines.length - 1]) lines.pop()
  if (lines.length) lines[0] = (lines[0] ?? "").trimStart()
  return lines
}

export function wrapsAttributes(el: Element): boolean {
  if (el.attributes.length < 2) return false
  const attrLength = Array.from(el.attributes).reduce((n, a) => n + a.name.length + escapeAttr(a.value).length + 4, 0)
  return el.nodeName.length + 1 + attrLength > WRAP_ATTRS_AT
}

export const piText = (pi: ProcessingInstruction) => `<?${pi.target}${pi.data ? " " + pi.data : ""}?>`

export function doctypeText(doctype: DocumentType): string {
  const publicPart = doctype.publicId ? ` PUBLIC "${doctype.publicId}"` : doctype.systemId ? " SYSTEM" : ""
  const systemPart = doctype.systemId ? ` "${doctype.systemId}"` : ""
  return `<!DOCTYPE ${doctype.name}${publicPart}${systemPart}>`
}

/** Element ancestors of a node, outermost first, stopping at the document's top-level nodes. */
export function ancestorsOf(node: Node, topLevel: ReadonlySet<Node>): Element[] {
  const chain: Element[] = []
  let current = node
  let parent = node.parentNode
  while (!topLevel.has(current) && parent && isElement(parent)) {
    chain.unshift(parent)
    current = parent
    parent = parent.parentNode
  }
  return chain
}

/** One XPath step: the element's name, with its position when it has same-named siblings. */
export function stepOf(el: Element): string {
  const siblings = el.parentElement ? Array.from(el.parentElement.children) : [el]
  const sameName = siblings.filter((sibling) => sibling.nodeName === el.nodeName)
  return sameName.length > 1 ? `${el.nodeName}[${sameName.indexOf(el) + 1}]` : el.nodeName
}
