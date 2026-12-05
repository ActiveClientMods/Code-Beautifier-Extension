import { CLASS } from "../classes"

/** Classes of elements whose text belongs to the view rather than to the document. */
const LABELS = [CLASS.foldedMore, CLASS.more, CLASS.buttonLabel]

/**
 * Returns a range for every occurrence of a query in the text under a node, also where an
 * occurrence spans several text nodes.
 *
 * @remarks
 * Labels of the view, such as the badges of folded parts and shortened values, are skipped.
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
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (node) => (isLabel(node.parentElement) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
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
  const haystack = joined.toLowerCase()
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

/**
 * Tells whether an element is a label of the view.
 *
 * @param element - The parent of a text node.
 * @returns Whether its text is not part of the document.
 */
function isLabel(element: Element | null): boolean {
  return element !== null && LABELS.some((label) => element.classList.contains(label))
}
