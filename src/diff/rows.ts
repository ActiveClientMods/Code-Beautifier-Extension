import type { DiffRun } from "./sequence-diff";

/** How a comparison is laid out: both files side by side, or the changes of both in one column. */
export type CompareLayout = "split" | "inline";

/** How many unchanged lines are shown before and after each change. */
const CONTEXT_LINES = 3;

/** A line that is the same in both files. */
export interface SameRow {
  /** Tells this kind of row apart from the others: the line is the same in both files. */
  readonly kind: "same";
  /** The line in the first file, counted from 0. */
  readonly left: number;
  /** The line in the second file, counted from 0. */
  readonly right: number;
}

/**
 * Side by side: a removed line beside an added one. Either is missing when more lines were
 * removed than added or the other way round.
 */
export interface PairRow {
  /** Tells this kind of row apart from the others: a removed and an added line side by side. */
  readonly kind: "pair";
  /** The removed line of the first file, counted from 0, or null if there is none. */
  readonly left: number | null;
  /** The added line of the second file, counted from 0, or null if there is none. */
  readonly right: number | null;
}

/** Inline: a removed line. */
export interface RemovedRow {
  /** Tells this kind of row apart from the others: a removed line, in one column. */
  readonly kind: "removed";
  /** The removed line of the first file, counted from 0. */
  readonly left: number;
  /** The added line it is compared with word by word, or null if there is none. */
  readonly right: number | null;
}

/** Inline: an added line. */
export interface AddedRow {
  /** Tells this kind of row apart from the others: an added line, in one column. */
  readonly kind: "added";
  /** The removed line it is compared with word by word, or null if there is none. */
  readonly left: number | null;
  /** The added line of the second file, counted from 0. */
  readonly right: number;
}

/** A row of lines. Its `kind` tells which of these it is. */
export type LineRow = SameRow | PairRow | RemovedRow | AddedRow;

/** Unchanged lines that are not shown. */
export interface SkippedRow {
  /** Tells this kind of row apart from the others: unchanged lines that are hidden. */
  readonly kind: "skipped";
  /** The first hidden line of the first file. */
  readonly left: number;
  /** The first hidden line of the second file. */
  readonly right: number;
  /** How many lines are hidden. */
  readonly count: number;
  /** Names the unchanged run, to expand it. */
  readonly key: number;
}

/** A row of a comparison. */
export type Row = LineRow | SkippedRow;

/** The rows of a comparison. */
export interface Rows {
  /** The rows, from the top. */
  readonly rows: readonly Row[];
  /** Where each change starts, as indexes into the rows. */
  readonly changes: readonly number[];
}

/**
 * Lays out a comparison in rows, with a few unchanged lines around each change and the
 * other unchanged lines hidden.
 *
 * @param runs - The runs of the comparison of the lines.
 * @param layout - Side by side or inline.
 * @param expanded - The keys of unchanged runs to show in full.
 * @param context - How many unchanged lines to show before and after each change.
 * @returns The rows, and where each change starts.
 */
export function layOutRows(
  runs: readonly DiffRun[],
  layout: CompareLayout,
  expanded: ReadonlySet<number> = new Set(),
  context = CONTEXT_LINES,
): Rows {
  const rows: Row[] = [];
  const changes: number[] = [];
  for (let index = 0; index < runs.length; index++) {
    const run = runs[index];
    if (run === undefined) continue;
    if (run.kind === "same") {
      const before = index === 0 ? 0 : context;
      const after = index === runs.length - 1 ? 0 : context;
      rows.push(...unchangedRows(run, before, after, expanded.has(run.aStart)));
      continue;
    }
    const removed = run.kind === "removed" ? run : undefined;
    const next = runs[index + 1];
    const added = run.kind === "added" ? run : next?.kind === "added" ? next : undefined;
    if (removed !== undefined && added !== undefined) index++;
    changes.push(rows.length);
    rows.push(...changedRows(removed, added, layout));
  }
  return { rows, changes };
}

/**
 * Lays out an unchanged run, hiding its middle unless that would hide fewer than two lines.
 *
 * @param run - The unchanged run.
 * @param before - How many of its first lines to show, after the change before it.
 * @param after - How many of its last lines to show, before the change after it.
 * @param expand - Whether to show all of it.
 * @returns Its rows.
 */
function unchangedRows(run: DiffRun, before: number, after: number, expand: boolean): Row[] {
  const hidden = run.count - before - after;
  const same = (from: number, to: number): Row[] =>
    Array.from({ length: to - from }, (_, offset) => ({
      kind: "same",
      left: run.aStart + from + offset,
      right: run.bStart + from + offset,
    }));
  if (expand || hidden < 2) return same(0, run.count);
  return [
    ...same(0, before),
    { kind: "skipped", left: run.aStart + before, right: run.bStart + before, count: hidden, key: run.aStart },
    ...same(run.count - after, run.count),
  ];
}

/**
 * Lays out one change: removed lines beside added ones, or removed lines first and then added ones.
 *
 * @param removed - The removed lines, if any.
 * @param added - The added lines, if any.
 * @param layout - Side by side or inline.
 * @returns Its rows.
 */
function changedRows(removed: DiffRun | undefined, added: DiffRun | undefined, layout: CompareLayout): LineRow[] {
  const removedCount = removed?.count ?? 0;
  const addedCount = added?.count ?? 0;
  const leftAt = (offset: number): number | null =>
    removed !== undefined && offset < removedCount ? removed.aStart + offset : null;
  const rightAt = (offset: number): number | null =>
    added !== undefined && offset < addedCount ? added.bStart + offset : null;
  if (layout === "split") {
    return Array.from({ length: Math.max(removedCount, addedCount) }, (_, offset) => ({
      kind: "pair",
      left: leftAt(offset),
      right: rightAt(offset),
    }));
  }
  return [
    ...Array.from({ length: removedCount }, (_, offset): LineRow => ({
      kind: "removed",
      left: leftAt(offset) ?? 0,
      right: rightAt(offset),
    })),
    ...Array.from({ length: addedCount }, (_, offset): LineRow => ({
      kind: "added",
      left: leftAt(offset),
      right: rightAt(offset) ?? 0,
    })),
  ];
}

/**
 * Counts the removed and added lines of a comparison.
 *
 * @param runs - The runs of the comparison.
 * @returns How many lines were removed and added.
 */
export function countChanges(runs: readonly DiffRun[]): { removed: number; added: number } {
  let removed = 0;
  let added = 0;
  for (const run of runs) {
    if (run.kind === "removed") removed += run.count;
    if (run.kind === "added") added += run.count;
  }
  return { removed, added };
}
