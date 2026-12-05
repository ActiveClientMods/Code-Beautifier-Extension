/** Namespace of XHTML. The view is built from XHTML elements, and Edge reports parse errors in them. */
export const XHTML_NAMESPACE = "http://www.w3.org/1999/xhtml"

/** Namespace bound to the reserved `xml:` prefix, as in `xml:space`. */
export const XML_NAMESPACE = "http://www.w3.org/XML/1998/namespace"

/** Returns whether a node is an element. */
export function isElement(node: Node): node is Element {
  return node.nodeType === Node.ELEMENT_NODE
}

/** Returns whether a node is a text node. CDATA sections don't count as text nodes here. */
export function isText(node: Node): node is Text {
  return node.nodeType === Node.TEXT_NODE
}

/** Returns whether a node is a CDATA section. */
export function isCData(node: Node): node is CDATASection {
  return node.nodeType === Node.CDATA_SECTION_NODE
}

/** Returns whether a node is a text node or a CDATA section, the two kinds of character content. */
export function isTextOrCData(node: Node): node is Text {
  return isText(node) || isCData(node)
}

/** Returns whether a node is a comment. */
export function isComment(node: Node): node is Comment {
  return node.nodeType === Node.COMMENT_NODE
}

/** Returns whether a node is a processing instruction, such as `<?xml-stylesheet href="a.css"?>`. */
export function isProcessingInstruction(node: Node): node is ProcessingInstruction {
  return node.nodeType === Node.PROCESSING_INSTRUCTION_NODE
}

/** Returns whether a node is a document type declaration (`<!DOCTYPE ...>`). */
export function isDocumentType(node: Node): node is DocumentType {
  return node.nodeType === Node.DOCUMENT_TYPE_NODE
}

/** Returns whether an attribute declares a namespace, either `xmlns` or `xmlns:prefix`. */
export function isNamespaceDeclaration(attribute: Attr): boolean {
  return attribute.name === "xmlns" || attribute.name.startsWith("xmlns:")
}

/**
 * Returns the children of an element that are shown.
 *
 * @remarks
 * Text that is only whitespace between tags is indentation in the file, not content, so it is left out.
 */
export function visibleChildren(element: Element): Node[] {
  return Array.from(element.childNodes).filter((child) => !(isText(child) && isWhitespace(child.data)))
}

/**
 * Returns the element ancestors of a node, outermost first.
 *
 * @param node - The node to start from. It is not part of the result.
 * @param topLevel - The top-level nodes of the document. The walk stops at them, so the
 *   container that Edge moved the document into is never included.
 */
export function ancestorsOf(node: Node, topLevel: ReadonlySet<Node>): Element[] {
  const ancestors: Element[] = []
  let current = node
  let parent = node.parentNode
  while (!topLevel.has(current) && parent && isElement(parent)) {
    ancestors.unshift(parent)
    current = parent
    parent = parent.parentNode
  }
  return ancestors
}

function isWhitespace(text: string): boolean {
  return !/\S/.test(text)
}
