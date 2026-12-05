import type { LayoutPolicy } from "./layout"
import { TextMarkupWriter } from "./markup-writer"
import { isElement } from "./nodes"

/** A line of the view that contains the query. */
export interface SearchMatch {
  /** The node the line shows. */
  readonly node: Node
  /** Whether the line is the closing tag of the element, which has a line of its own. */
  readonly isClosingTag: boolean
}

/**
 * Returns every line of the view that contains the query, in document order.
 *
 * @remarks
 * Each line is searched as the view shows it, with its tags and its escaped text, so
 * `<p>` finds `p` elements and `&amp;` finds an escaped ampersand. Matches are looked up in
 * the XML itself rather than in the view, so parts that are folded and not drawn yet are
 * found too. Wrapped attributes are searched as if they were on one line, separated by spaces.
 *
 * @param topLevel - The top-level nodes of the document.
 * @param query - The query, in lower case.
 * @param layout - The layout of the view, which decides what is drawn on one line.
 * @returns The lines that contain the query.
 */
export function findMatches(topLevel: ReadonlySet<Node>, query: string, layout: LayoutPolicy): SearchMatch[] {
  const found: SearchMatch[] = []
  const test = (node: Node, text: string, isClosingTag = false): void => {
    if (lowerCaseKeepingLength(text).includes(query)) found.push({ node, isClosingTag })
  }
  const visit = (node: Node): void => {
    const line = new TextMarkupWriter()
    if (!isElement(node)) {
      line.ownLine(node)
      test(node, line.text)
      return
    }
    const elementLayout = layout.layoutOf(node)
    if (elementLayout.kind !== "block") {
      line.leaf(node, elementLayout, false)
      test(node, line.text)
      return
    }
    line.openingTag(node, { selfClosing: false, wrapAttributes: false })
    test(node, line.text)
    elementLayout.children.forEach(visit)
    const closingLine = new TextMarkupWriter()
    closingLine.closingTag(node)
    test(node, closingLine.text, true)
  }
  topLevel.forEach(visit)
  return found
}

/**
 * Converts text to lower case without changing where its characters are.
 *
 * @remarks
 * A few characters, such as `İ`, become longer in lower case, which would move every hit after
 * them. Those keep their case.
 *
 * @param text - The text.
 * @returns The text in lower case, as long as the original.
 */
export function lowerCaseKeepingLength(text: string): string {
  const lower = text.toLowerCase()
  if (lower.length === text.length) return lower
  return Array.from(text, (char) => {
    const lowerChar = char.toLowerCase()
    return lowerChar.length === char.length ? lowerChar : char
  }).join("")
}
