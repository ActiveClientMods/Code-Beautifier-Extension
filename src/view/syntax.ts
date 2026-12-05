import { commentMarkup, escapeAttribute, escapeVerbatimText, processingInstructionMarkup } from "../xml/markup"
import { isCData, isComment, isElement, isNamespaceDeclaration, isProcessingInstruction, isText } from "../xml/nodes"
import { CLASS } from "./classes"
import { appendSpan, createElement } from "./dom"

/** How an opening tag is drawn. */
export interface OpeningTagOptions {
  /** Whether the tag ends with `/>`. */
  selfClosing: boolean
  /** Whether each attribute goes on a line of its own. */
  wrapAttributes: boolean
}

/**
 * Appends text that is already escaped. Entity references such as `&amp;` get a colour of their own.
 *
 * @param parent - The element to append to.
 * @param escaped - The escaped text.
 * @param className - The class of the parts that are not entity references.
 */
export function appendEscaped(parent: Element, escaped: string, className: string): void {
  for (const part of escaped.split(/(&#?\w+;)/)) {
    if (part) appendSpan(parent, part, part.startsWith("&") ? CLASS.entity : className)
  }
}

/** Appends a CDATA section with the given content. */
export function appendCData(parent: Element, text: string): void {
  appendSpan(parent, "<![CDATA[", CLASS.cdata)
  appendSpan(parent, text, CLASS.text)
  appendSpan(parent, "]]>", CLASS.cdata)
}

/** Appends the opening tag of an element, with all its attributes. */
export function appendOpeningTag(parent: Element, element: Element, options: OpeningTagOptions): void {
  appendSpan(parent, "<", CLASS.punctuation)
  appendQualifiedName(parent, element.nodeName, CLASS.tagName)
  let lastLine = parent
  for (const attribute of Array.from(element.attributes)) {
    if (options.wrapAttributes) {
      lastLine = parent.appendChild(createElement("span", CLASS.attributeLine))
    } else {
      appendSpan(parent, " ")
    }
    appendAttribute(lastLine, attribute)
  }
  appendSpan(lastLine, options.selfClosing ? "/>" : ">", CLASS.punctuation)
}

/** Appends the closing tag of an element and returns it. */
export function appendClosingTag(parent: Element, element: Element): HTMLSpanElement {
  const tag = parent.appendChild(createElement("span", CLASS.closingTag))
  appendSpan(tag, "</", CLASS.punctuation)
  appendQualifiedName(tag, element.nodeName, CLASS.tagName)
  appendSpan(tag, ">", CLASS.punctuation)
  return tag
}

/** Appends a node inside `xml:space="preserve"`, highlighted, with every character kept where it is. */
export function appendVerbatim(parent: Element, node: Node): void {
  if (isElement(node)) {
    const hasContent = node.firstChild !== null
    appendOpeningTag(parent, node, { selfClosing: !hasContent, wrapAttributes: false })
    if (hasContent) {
      node.childNodes.forEach((child) => {
        appendVerbatim(parent, child)
      })
      appendClosingTag(parent, node)
    }
  } else if (isCData(node)) {
    appendCData(parent, node.data)
  } else if (isText(node)) {
    appendEscaped(parent, escapeVerbatimText(node.data), CLASS.text)
  } else if (isComment(node)) {
    appendSpan(parent, commentMarkup(node.data), CLASS.comment)
  } else if (isProcessingInstruction(node)) {
    appendSpan(parent, processingInstructionMarkup(node), CLASS.processingInstruction)
  }
}

function appendAttribute(parent: Element, attribute: Attr): void {
  if (isNamespaceDeclaration(attribute)) {
    appendSpan(parent, attribute.name, [CLASS.attribute, CLASS.namespaceDeclaration])
  } else {
    appendQualifiedName(parent, attribute.name, CLASS.attribute)
  }
  appendSpan(parent, "=", CLASS.punctuation)
  appendSpan(parent, '"', CLASS.value)
  appendEscaped(parent, escapeAttribute(attribute.value), CLASS.value)
  appendSpan(parent, '"', CLASS.value)
}

/** Appends a name like `soap:Body`, with the prefix in a colour of its own. */
function appendQualifiedName(parent: Element, name: string, className: string): void {
  const colon = name.indexOf(":")
  if (colon > 0) {
    appendSpan(parent, name.slice(0, colon + 1), CLASS.prefix)
    appendSpan(parent, name.slice(colon + 1), className)
  } else {
    appendSpan(parent, name, className)
  }
}
