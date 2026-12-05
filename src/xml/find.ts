import type { LayoutPolicy } from "./layout"
import { ancestorsOf, isElement, visitNode } from "./nodes"
import { preservesWhitespace } from "./whitespace"

/**
 * Returns the XML nodes that contain the query, in document order, one for each line of the view.
 *
 * @remarks
 * Matches are looked up in the XML itself rather than in the view, so parts that are
 * folded and not drawn yet are found too.
 *
 * @param topLevel - The top-level nodes of the document.
 * @param query - The query, in lower case.
 * @param layout - The layout of the view, which decides what is drawn on one line.
 * @returns For each line that contains a match, the node that the line shows.
 */
export function findMatches(topLevel: ReadonlySet<Node>, query: string, layout: LayoutPolicy): Node[] {
  const found: Node[] = []
  const visit = (node: Node): void => {
    if (searchableText(node)?.toLowerCase().includes(query)) {
      const owner = lineOwner(node, topLevel, layout)
      if (found.at(-1) !== owner) found.push(owner)
    }
    node.childNodes.forEach(visit)
  }
  topLevel.forEach(visit)
  return found
}

/**
 * Returns the text of a node that search looks at, as it appears in the view.
 *
 * @param node - Any node.
 * @returns The text, or null for nodes that are not searched.
 */
function searchableText(node: Node): string | null {
  return visitNode<string | null>(node, {
    element: (element) => {
      const attributes = Array.from(element.attributes, ({ name, value }) => `${name}="${value}"`)
      return [element.nodeName, ...attributes].join(" ")
    },
    text: (text) => text.data,
    cdata: (cdata) => cdata.data,
    comment: (comment) => comment.data,
    processingInstruction: (instruction) => `${instruction.target} ${instruction.data}`,
    doctype: () => null,
    other: () => null,
  })
}

/**
 * Returns the node whose line shows a node: the node itself, or the element whose line it is drawn on.
 *
 * @param node - The node.
 * @param topLevel - The top-level nodes of the document.
 * @param layout - The layout of the view.
 * @returns The node that owns the line.
 */
function lineOwner(node: Node, topLevel: ReadonlySet<Node>, layout: LayoutPolicy): Node {
  const verbatim = [...ancestorsOf(node, topLevel), node].find((n) => isElement(n) && preservesWhitespace(n))
  if (verbatim) return verbatim
  const parent = node.parentNode
  const isInline = parent !== null && isElement(parent) && layout.layoutOf(parent).kind === "inline"
  return !isElement(node) && !topLevel.has(node) && isInline ? parent : node
}
