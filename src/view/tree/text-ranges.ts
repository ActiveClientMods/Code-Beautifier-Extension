import type { TextQuery } from "../../formats/core/query"
import { CLASS } from "../classes"

/**
 * Classes of elements whose text is not searched: labels and buttons of the view, and the
 * closing tag on a folded line, which search finds on the closing tag's own line.
 */
const SKIPPED = [CLASS.foldedMore, CLASS.foldedClosingTag, CLASS.more, CLASS.attachment]
/** Put between the text of two lines. Each line is searched on its own, so no hit spans two. */
const LINE_SEPARATOR = "\0"

/**
 * Returns a range for every hit of a query in the text under a node, also where a hit spans
 * several text nodes of the same line.
 *
 * @param root - The part of the view to search in.
 * @param query - What to find.
 * @param limit - The most ranges to return.
 * @returns The ranges, in document order.
 */
export function findTextRanges(root: Node, query: TextQuery, limit: number): Range[] {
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
  let lineStart = 0
  for (const line of joined.split(LINE_SEPARATOR)) {
    for (const [start, end] of query.hits(line, limit - ranges.length)) {
      const first = textIndexAt(lineStart + start)
      const last = textIndexAt(lineStart + end - 1)
      const startText = texts[first]
      const endText = texts[last]
      if (!startText || !endText) continue
      const range = document.createRange()
      range.setStart(startText, lineStart + start - (starts[first] ?? 0))
      range.setEnd(endText, lineStart + end - (starts[last] ?? 0))
      ranges.push(range)
    }
    if (ranges.length >= limit) break
    lineStart += line.length + LINE_SEPARATOR.length
  }
  return ranges
}

/**
 * Returns a range over the name on a line: the tag name with its prefix, or the key.
 *
 * @param line - A line of the view.
 * @returns The range, over the whole line if it has no name.
 */
export function nameRangeOf(line: HTMLElement): Range {
  const range = document.createRange()
  const name = line.querySelector(`.${CLASS.tagName}, .${CLASS.key}`)
  if (!name) {
    range.selectNodeContents(line)
    return range
  }
  const prefix = name.previousElementSibling
  range.setStartBefore(prefix?.classList.contains(CLASS.prefix) ? prefix : name)
  range.setEndAfter(name)
  return range
}
