/** Namespace of XHTML. The view is built from XHTML elements, and Chromium reports parse errors in them. */
export const XHTML_NAMESPACE = "http://www.w3.org/1999/xhtml";

/** Namespace of the report Firefox gives instead of a document that is not well-formed. */
export const FIREFOX_ERROR_NAMESPACE = "http://www.mozilla.org/newlayout/xml/parsererror.xml";

/** Namespace bound to the reserved `xml:` prefix, as in `xml:space`. */
export const XML_NAMESPACE = "http://www.w3.org/XML/1998/namespace";

/**
 * Returns whether a node is an element.
 *
 * @param node - Any node.
 * @returns Whether it is an element.
 */
export function isElement(node: Node): node is Element {
  return node.nodeType === Node.ELEMENT_NODE;
}

/**
 * Returns whether a node is a text node. CDATA sections don't count as text nodes here.
 *
 * @param node - Any node.
 * @returns Whether it is a text node.
 */
export function isText(node: Node): node is Text {
  return node.nodeType === Node.TEXT_NODE;
}

/**
 * Returns whether a node is a CDATA section.
 *
 * @param node - Any node.
 * @returns Whether it is a CDATA section.
 */
export function isCData(node: Node): node is CDATASection {
  return node.nodeType === Node.CDATA_SECTION_NODE;
}

/**
 * Returns whether a node is a text node or a CDATA section, the two kinds of character content.
 *
 * @param node - Any node.
 * @returns Whether it is character content.
 */
export function isTextOrCData(node: Node): node is Text {
  return isText(node) || isCData(node);
}

/**
 * Returns whether a node is a comment.
 *
 * @param node - Any node.
 * @returns Whether it is a comment.
 */
function isComment(node: Node): node is Comment {
  return node.nodeType === Node.COMMENT_NODE;
}

/**
 * Returns whether a node is a processing instruction, such as `<?xml-stylesheet href="a.css"?>`.
 *
 * @param node - Any node.
 * @returns Whether it is a processing instruction.
 */
export function isProcessingInstruction(node: Node): node is ProcessingInstruction {
  return node.nodeType === Node.PROCESSING_INSTRUCTION_NODE;
}

/**
 * Returns whether a node is a document type declaration (`<!DOCTYPE ...>`).
 *
 * @param node - Any node.
 * @returns Whether it is a document type declaration.
 */
function isDocumentType(node: Node): node is DocumentType {
  return node.nodeType === Node.DOCUMENT_TYPE_NODE;
}

/**
 * Returns whether an attribute declares a namespace, either `xmlns` or `xmlns:prefix`.
 *
 * @param attribute - Any attribute.
 * @returns Whether it is a namespace declaration.
 */
export function isNamespaceDeclaration(attribute: Attr): boolean {
  return attribute.name === "xmlns" || attribute.name.startsWith("xmlns:");
}

/**
 * Returns whether a node is of a kind the view shows: an element, text, CDATA, a comment, a
 * processing instruction or a document type declaration.
 *
 * @param node - Any node.
 * @returns Whether it is shown.
 */
export function isShown(node: Node): boolean {
  return visitNode(node, {
    element: () => true,
    text: () => true,
    cdata: () => true,
    comment: () => true,
    processingInstruction: () => true,
    doctype: () => true,
    other: () => false,
  });
}

/**
 * One handler for each kind of node in an XML document.
 *
 * @typeParam R - What every handler returns.
 */
export interface NodeVisitor<R> {
  element(node: Element): R;
  text(node: Text): R;
  cdata(node: CDATASection): R;
  comment(node: Comment): R;
  processingInstruction(node: ProcessingInstruction): R;
  doctype(node: DocumentType): R;
  /** Kinds the view never shows, such as attributes or document fragments. */
  other(node: Node): R;
}

/**
 * Calls the handler for the kind of a node.
 *
 * @remarks
 * Every place that treats node kinds differently goes through here, so a visitor that
 * forgets a kind is a type error rather than a silently skipped node.
 *
 * @typeParam R - What the handlers return.
 * @param node - The node.
 * @param visitor - The handlers.
 * @returns What the matching handler returned.
 */
export function visitNode<R>(node: Node, visitor: NodeVisitor<R>): R {
  if (isElement(node)) return visitor.element(node);
  if (isCData(node)) return visitor.cdata(node);
  if (isText(node)) return visitor.text(node);
  if (isComment(node)) return visitor.comment(node);
  if (isProcessingInstruction(node)) return visitor.processingInstruction(node);
  if (isDocumentType(node)) return visitor.doctype(node);
  return visitor.other(node);
}

/**
 * Returns the children of an element that are shown.
 *
 * @remarks
 * Text that is only whitespace between tags is indentation in the file, not content, so it is
 * left out, and so are kinds of nodes the view does not show.
 *
 * @param element - The element.
 * @returns Its children without whitespace-only text.
 */
export function visibleChildren(element: Element): Node[] {
  return Array.from(element.childNodes).filter(
    (child) => isShown(child) && !(isText(child) && isWhitespace(child.data)),
  );
}

/**
 * Returns the element ancestors of a node, outermost first.
 *
 * @param node - The node to start from. It is not part of the result.
 * @param topLevel - The top-level nodes of the document. The walk stops at them, so the
 *   container that the browser moved the document into is never included.
 * @returns The ancestors.
 */
export function ancestorsOf(node: Node, topLevel: ReadonlySet<Node>): Element[] {
  const ancestors: Element[] = [];
  let current = node;
  let parent = node.parentNode;
  while (!topLevel.has(current) && parent && isElement(parent)) {
    ancestors.unshift(parent);
    current = parent;
    parent = parent.parentNode;
  }
  return ancestors;
}

/**
 * Returns whether text is only whitespace.
 *
 * @param text - Any text.
 * @returns Whether it has no other characters.
 */
function isWhitespace(text: string): boolean {
  return !/\S/.test(text);
}
