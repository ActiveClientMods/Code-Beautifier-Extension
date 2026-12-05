import { lowerCaseKeepingLength } from "../../language/find"
import { CLASS } from "../classes"

/**
 * Classes of elements whose text is not searched: labels and buttons of the view, and the
 * closing tag on a folded line, which search finds on the closing tag's own line.
 */
const SKIPPED = [CLASS.foldedMore, CLASS.foldedClosingTag, CLASS.more, CLASS.attachment]
/** Put between the text of two lines, so no hit spans both. A query never contains it. */
const LINE_SEPARATOR = "\0"

/**
 * Returns a range for every occurrence of a query in the text under a node, also where an
 * occurrence spans several text nodes of the same line.
 *
 * @param root - The part of the view to search in.
 * @param query - The query, in lower case.
 * @param limit - The most ranges to return.
 * @returns The ranges, in document order.
 */
export function findTextRanges(root: Node, query: string, limit: number): Range[] {
  const texts: Text[] = []
  const starts: number[] = []
  let joined = ""
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode: (node) => {
      if (!(node instanceof Element)) return NodeFilter.FILTER_ACCEPT
      if (SKIPPED.some((name) => node.classList.contains(name))) return NodeFilter.FILTER_REJECT
      if (node.classList.contains(CLASS.line) || node.classList.contains(CLASS.subLine)) joined += LINE_SEPARATOR
      return NodeFilter.FILTER_SKIP
    },
  })
  while (walker.nextNode()) {
    const text = walker.currentNode as Text
    starts.push(joined.length)
    texts.push(text)
    joined += text.data
  }

  /**
   * Finds the text node that holds a character: the last one starting at or before it.
   *
   * @param offset - The position of the character in the joined text.
   * @returns The index of the text node.
   */
  const textIndexAt = (offset: number): number => {
    let low = 0
    let high = starts.length - 1
    while (low < high) {
      const middle = Math.ceil((low + high) / 2)
      if ((starts[middle] ?? 0) <= offset) low = middle
      else high = middle - 1
    }
    return low
  }

  const ranges: Range[] = []
  const haystack = lowerCaseKeepingLength(joined)
  let at = haystack.indexOf(query)
  while (at >= 0 && ranges.length < limit) {
    const end = at + query.length
    const first = textIndexAt(at)
    const last = textIndexAt(end - 1)
    const startText = texts[first]
    const endText = texts[last]
    if (startText && endText) {
      const range = document.createRange()
      range.setStart(startText, at - (starts[first] ?? 0))
      range.setEnd(endText, end - (starts[last] ?? 0))
      ranges.push(range)
    }
    at = haystack.indexOf(query, end)
  }
  return ranges
}
