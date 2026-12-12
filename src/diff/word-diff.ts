import { diffSequences } from "./sequence-diff";

/** A part of a line, from its first character up to before its end. */
export type Span = readonly [start: number, end: number];

/** The changed parts of a line before and after a change. */
export interface WordChanges {
  /** The parts of the old line that were removed. */
  readonly removed: readonly Span[];
  /** The parts of the new line that were added. */
  readonly added: readonly Span[];
}

/** Lines longer than this are not split into words but count as changed as a whole. */
export const WORD_DIFF_LIMIT = 5000;

/** The most removed and added words looked for in one pair of lines. */
const MAX_COST = 500;

/** A word, a run of white space, or one other character. Together they give back the whole line. */
const TOKEN = /\s+|[\p{L}\p{N}_]+|[^\s\p{L}\p{N}_]/gu;

/**
 * Finds the words, spaces and punctuation that changed between two versions of a line.
 *
 * @remarks
 * Changed parts on one side that only have white space between them become one part. Lines
 * over {@link WORD_DIFF_LIMIT} characters, and pairs too different to compare quickly, count
 * as changed as a whole.
 *
 * @param before - The old line.
 * @param after - The new line.
 * @returns The changed parts of both lines.
 */
export function diffWords(before: string, after: string): WordChanges {
  if (before.length > WORD_DIFF_LIMIT || after.length > WORD_DIFF_LIMIT) return wholeLines(before, after);
  const left = before.match(TOKEN) ?? [];
  const right = after.match(TOKEN) ?? [];
  const diff = diffSequences(left, right, MAX_COST);
  if (diff.truncated) return wholeLines(before, after);
  const leftStarts = startsOf(left);
  const rightStarts = startsOf(right);
  const removed: Span[] = [];
  const added: Span[] = [];
  for (const { kind, aStart, bStart, count } of diff.runs) {
    if (kind === "removed") removed.push([leftStarts[aStart] ?? 0, leftStarts[aStart + count] ?? 0]);
    if (kind === "added") added.push([rightStarts[bStart] ?? 0, rightStarts[bStart + count] ?? 0]);
  }
  return { removed: joinAcrossSpaces(removed, before), added: joinAcrossSpaces(added, after) };
}

/**
 * Marks both lines as changed as a whole.
 *
 * @param before - The old line.
 * @param after - The new line.
 * @returns One part for each line that is not empty.
 */
function wholeLines(before: string, after: string): WordChanges {
  return {
    removed: before === "" ? [] : [[0, before.length]],
    added: after === "" ? [] : [[0, after.length]],
  };
}

/**
 * Finds where each token starts in its line, with the end of the line after the last one.
 *
 * @param tokens - The tokens of a line.
 * @returns The start of each token, then the length of the line.
 */
function startsOf(tokens: readonly string[]): number[] {
  const starts = [0];
  let at = 0;
  for (const token of tokens) {
    at += token.length;
    starts.push(at);
  }
  return starts;
}

/**
 * Joins neighbouring parts that only have white space between them.
 *
 * @param spans - The parts, in order.
 * @param line - The line they are in.
 * @returns The joined parts.
 */
function joinAcrossSpaces(spans: readonly Span[], line: string): Span[] {
  const joined: Span[] = [];
  for (const span of spans) {
    const last = joined.at(-1);
    if (last !== undefined && line.slice(last[1], span[0]).trim() === "")
      joined[joined.length - 1] = [last[0], span[1]];
    else joined.push(span);
  }
  return joined;
}
