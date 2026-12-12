import type { TextQuery } from "../../formats/core/query";
import { CLASS } from "../classes";

/**
 * Classes of elements whose text is not searched: labels and buttons of the view, and the
 * closing tag on a folded line, which search finds on the closing tag's own line.
 */
const SKIPPED = [CLASS.foldedMore, CLASS.foldedClosingTag, CLASS.more, CLASS.attachment];
/** Put between the text of two lines. Each line is searched on its own, so no hit spans two. */
const LINE_SEPARATOR = "\0";

/** The text of the lines under a node, joined, and the text nodes it came from. */
interface JoinedText {
  /** The text, with {@link LINE_SEPARATOR} before each line. */
  readonly text: string;
  /** The text nodes, in the order of the page. */
  readonly nodes: readonly Text[];
  /** Where each text node starts in the joined text. */
  readonly starts: readonly number[];
}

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
  const joined = joinText(root);
  const ranges: Range[] = [];
  let lineStart = 0;
  for (const line of joined.text.split(LINE_SEPARATOR)) {
    for (const [start, end] of query.hits(line, limit - ranges.length)) {
      const range = rangeOf(joined, lineStart + start, lineStart + end);
      if (range) ranges.push(range);
    }
    if (ranges.length >= limit) break;
    lineStart += line.length + LINE_SEPARATOR.length;
  }
  return ranges;
}

/**
 * Joins the text under a node that is searched, with a separator before each line.
 *
 * @param root - The part of the view to search in.
 * @returns The joined text and the text nodes it came from.
 */
function joinText(root: Node): JoinedText {
  const nodes: Text[] = [];
  const starts: number[] = [];
  let text = "";
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode: (node) => {
      if (!(node instanceof Element)) return NodeFilter.FILTER_ACCEPT;
      if (SKIPPED.some((name) => node.classList.contains(name))) return NodeFilter.FILTER_REJECT;
      if (node.classList.contains(CLASS.line) || node.classList.contains(CLASS.subLine)) text += LINE_SEPARATOR;
      return NodeFilter.FILTER_SKIP;
    },
  });
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    starts.push(text.length);
    nodes.push(node);
    text += node.data;
  }
  return { text, nodes, starts };
}

/**
 * Returns the range of a part of the joined text, from the text node of its first character
 * to the one of its last.
 *
 * @param joined - The joined text.
 * @param start - Where the part starts in it.
 * @param end - Where the part ends in it.
 * @returns The range, or undefined if the part lies outside the text nodes.
 */
function rangeOf(joined: JoinedText, start: number, end: number): Range | undefined {
  const first = textIndexAt(joined.starts, start);
  const last = textIndexAt(joined.starts, end - 1);
  const startText = joined.nodes[first];
  const endText = joined.nodes[last];
  if (!startText || !endText) return undefined;
  const range = document.createRange();
  range.setStart(startText, start - (joined.starts[first] ?? 0));
  range.setEnd(endText, end - (joined.starts[last] ?? 0));
  return range;
}

/**
 * Finds the text node that holds a character: the last one starting at or before it.
 *
 * @param starts - Where each text node starts in the joined text.
 * @param offset - The position of the character in the joined text.
 * @returns The index of the text node.
 */
function textIndexAt(starts: readonly number[], offset: number): number {
  let low = 0;
  let high = starts.length - 1;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if ((starts[middle] ?? 0) <= offset) low = middle;
    else high = middle - 1;
  }
  return low;
}

/**
 * Returns a range over the name on a line: the tag name with its prefix, or the key.
 *
 * @param line - A line of the view.
 * @returns The range, over the whole line if it has no name.
 */
export function nameRangeOf(line: HTMLElement): Range {
  const range = document.createRange();
  const name = line.querySelector(`.${CLASS.tagName}, .${CLASS.key}`);
  if (!name) {
    range.selectNodeContents(line);
    return range;
  }
  const prefix = name.previousElementSibling;
  range.setStartBefore(prefix?.classList.contains(CLASS.prefix) ? prefix : name);
  range.setEndAfter(name);
  return range;
}
