import type { Syntax } from "./syntax"
import { TextSink } from "./token-sink"

/**
 * A line of the view that contains the query.
 *
 * @typeParam N - The type of the nodes.
 */
export interface SearchMatch<N> {
  /** The node the line shows. */
  readonly node: N
  /** Whether the line is the last line of a block, such as a closing tag. */
  readonly isClosingLine: boolean
}

/**
 * Returns every line of the view that contains the query, in document order.
 *
 * @remarks
 * Each line is searched as the view shows it, so in XML `<p>` finds `p` elements and
 * `&amp;` finds an escaped ampersand. Matches are looked up in the nodes rather than in the
 * view, so parts that are folded and not drawn yet are found too. A line that the view breaks,
 * such as a tag with wrapped attributes, is searched as one line with spaces at the breaks.
 *
 * @typeParam N - The type of the nodes.
 * @param nodes - The top-level nodes.
 * @param query - The query, in lower case.
 * @param syntax - How the nodes are laid out and written.
 * @returns The lines that contain the query.
 */
export function findMatches<N extends object>(nodes: Iterable<N>, query: string, syntax: Syntax<N>): SearchMatch<N>[] {
  const found: SearchMatch<N>[] = []
  const test = (node: N, isClosingLine: boolean, write: (sink: TextSink) => void): void => {
    if (lowerCaseKeepingLength(TextSink.write(write, { oneLine: true })).includes(query)) {
      found.push({ node, isClosingLine })
    }
  }
  const visit = (node: N): void => {
    test(node, false, (sink) => {
      syntax.writeLine(node, sink)
    })
    const shape = syntax.shapeOf(node)
    if (shape.kind !== "block") return
    shape.children.forEach(visit)
    if (syntax.writeClosingLine) {
      test(node, true, (sink) => {
        syntax.writeClosingLine?.(node, sink)
      })
    }
  }
  for (const node of nodes) visit(node)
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
