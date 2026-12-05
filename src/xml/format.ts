import { COPY_INDENT } from "../settings"
import { hasLongOpeningTag, layoutOf } from "./layout"
import {
  cdataMarkup,
  commentMarkup,
  doctypeMarkup,
  escapeAttribute,
  escapeText,
  escapeVerbatimText,
  processingInstructionMarkup,
} from "./markup"
import { isCData, isComment, isDocumentType, isElement, isProcessingInstruction, isText } from "./nodes"
import { dedentLines, displayLines } from "./whitespace"

/**
 * Formats a whole document the way the beautified view shows it.
 *
 * @param nodes - The top-level nodes of the document.
 * @param declaration - The `<?xml ...?>` declaration, or an empty string if there is none.
 * @returns The formatted text, ending with a line break.
 */
export function formatDocument(nodes: readonly Node[], declaration: string): string {
  const lines = nodes.flatMap((node) => formatNode(node))
  if (declaration) lines.unshift(declaration)
  return lines.join("\n") + "\n"
}

/**
 * Formats one node and everything inside it.
 *
 * @param node - The node to format.
 * @param depth - How many levels the node is indented by.
 * @returns The formatted lines, without line breaks.
 */
export function formatNode(node: Node, depth = 0): string[] {
  const indent = COPY_INDENT.repeat(depth)
  if (isElement(node)) return formatElement(node, depth)
  if (isCData(node)) return [indent + cdataMarkup(node.data)]
  if (isText(node)) return displayLines(node.data).map((line) => indent + escapeText(line))
  if (isComment(node)) return [indent + commentMarkup(dedentLines(node.data).join("\n" + indent))]
  if (isProcessingInstruction(node)) return [indent + processingInstructionMarkup(node)]
  if (isDocumentType(node)) return [indent + doctypeMarkup(node)]
  return []
}

function formatElement(element: Element, depth: number): string[] {
  const indent = COPY_INDENT.repeat(depth)
  const name = element.nodeName
  const attributes = Array.from(element.attributes, attributeMarkup)
  const openingTag = hasLongOpeningTag(element)
    ? `<${name}\n` + attributes.map((attribute) => indent + COPY_INDENT + attribute).join("\n")
    : `<${name}` + attributes.map((attribute) => ` ${attribute}`).join("")

  const layout = layoutOf(element)
  switch (layout.kind) {
    case "empty":
      return [`${indent}${openingTag}/>`]
    case "verbatim": {
      const content = Array.from(element.childNodes, verbatimMarkup).join("")
      return [`${indent}${openingTag}>${content}</${name}>`]
    }
    case "inline": {
      const escape = layout.isVerbatim ? escapeVerbatimText : escapeText
      const content = layout.isCData ? cdataMarkup(layout.text) : escape(layout.text)
      return [`${indent}${openingTag}>${content}</${name}>`]
    }
    case "block":
      return [
        `${indent}${openingTag}>`,
        ...layout.children.flatMap((child) => formatNode(child, depth + 1)),
        `${indent}</${name}>`,
      ]
  }
}

/** Markup of whitespace-preserving content, with every character kept and no indentation added. */
function verbatimMarkup(node: Node): string {
  if (isElement(node)) {
    const name = node.nodeName
    const attributes = Array.from(node.attributes, (attribute) => ` ${attributeMarkup(attribute)}`).join("")
    if (!node.firstChild) return `<${name}${attributes}/>`
    const content = Array.from(node.childNodes, verbatimMarkup).join("")
    return `<${name}${attributes}>${content}</${name}>`
  }
  if (isCData(node)) return cdataMarkup(node.data)
  if (isText(node)) return escapeVerbatimText(node.data)
  if (isComment(node)) return commentMarkup(node.data)
  if (isProcessingInstruction(node)) return processingInstructionMarkup(node)
  return ""
}

function attributeMarkup(attribute: Attr): string {
  return `${attribute.name}="${escapeAttribute(attribute.value)}"`
}
