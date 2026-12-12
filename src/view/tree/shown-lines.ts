/** The lines of a folded entry: where it starts and which lines folding it hides. */
export interface Fold {
  /** The entry's first line. */
  readonly start: number;
  /** The first line it hides, such as the line of its first child. */
  readonly hiddenFrom: number;
  /** The last line it hides, such as its closing tag. */
  readonly hiddenTo: number;
}

/** Where lines of the file are among the lines that are shown. */
export interface ShownLines {
  /** For each line asked about, its place among the shown lines, counted from 1. */
  readonly lines: number[];
  /** How many lines are shown. */
  readonly count: number;
}

/**
 * Finds where lines of the formatted file are once folded entries hide their content.
 *
 * @remarks
 * A line inside a folded entry is placed on the entry's first line, which is where it would
 * be unfolded.
 *
 * @param lines - Lines of the formatted file, counted from 1, in order.
 * @param folds - The folded entries that are shown, in order and not nested in each other.
 * @param count - How many lines the formatted file has.
 * @returns The places of the lines, and how many lines are shown.
 */
export function shownLines(lines: readonly number[], folds: readonly Fold[], count: number): ShownLines {
  let hiddenBefore = 0;
  let next = 0;
  const shown = lines.map((line) => {
    for (let fold = folds[next]; fold && fold.hiddenTo < line; fold = folds[++next]) {
      hiddenBefore += fold.hiddenTo - fold.hiddenFrom + 1;
    }
    const fold = folds[next];
    return (fold && fold.hiddenFrom <= line ? fold.start : line) - hiddenBefore;
  });
  const hidden = folds.reduce((sum, fold) => sum + fold.hiddenTo - fold.hiddenFrom + 1, 0);
  return { lines: shown, count: count - hidden };
}
