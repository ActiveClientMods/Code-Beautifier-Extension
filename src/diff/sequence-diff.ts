/** A run of items that are the same in both sequences, only in the first, or only in the second. */
export interface DiffRun {
  /** Whether its items are in both sequences, only in the first or only in the second. */
  readonly kind: "same" | "removed" | "added";
  /** Where the run starts in the first sequence. For `added`, where its items go in. */
  readonly aStart: number;
  /** Where the run starts in the second sequence. For `removed`, where its items were. */
  readonly bStart: number;
  /** How many items it has, at least one. */
  readonly count: number;
}

/** How two sequences differ. */
export interface Diff {
  /** The runs in order. In each change, what was removed comes before what was added. */
  readonly runs: readonly DiffRun[];
  /**
   * Whether the comparison stopped at its cost limit. Then everything between the common start
   * and end counts as replaced as a whole.
   */
  readonly truncated: boolean;
}

/** How many removed and added items a comparison looks for at most, so very different sequences can't take long. */
const DEFAULT_MAX_COST = 2000;

/** One step of the edit script: an item kept, removed from the first sequence or added from the second. */
type Step = "same" | "removed" | "added";

/**
 * Compares two sequences, such as the lines of two files, with the fewest removed and added items.
 *
 * @remarks
 * The common start and end are set aside first. The rest is compared with Myers' algorithm, in
 * time that grows with the length of the sequences times the number of differences. Past the
 * cost limit it stops, and the rest counts as replaced.
 *
 * @param a - The first sequence.
 * @param b - The second sequence.
 * @param maxCost - The most removed and added items to look for.
 * @returns The runs, and whether the comparison stopped at the limit.
 */
export function diffSequences(a: readonly string[], b: readonly string[], maxCost = DEFAULT_MAX_COST): Diff {
  let prefix = 0;
  while (prefix < a.length && prefix < b.length && a[prefix] === b[prefix]) prefix++;
  let suffix = 0;
  while (
    suffix < a.length - prefix &&
    suffix < b.length - prefix &&
    a[a.length - 1 - suffix] === b[b.length - 1 - suffix]
  ) {
    suffix++;
  }
  const middleA = a.slice(prefix, a.length - suffix);
  const middleB = b.slice(prefix, b.length - suffix);
  const steps = shortestEdit(middleA, middleB, maxCost);
  const truncated = steps === null;
  const middle: Step[] = steps ?? [
    ...Array<Step>(middleA.length).fill("removed"),
    ...Array<Step>(middleB.length).fill("added"),
  ];
  const all: Step[] = [...Array<Step>(prefix).fill("same"), ...middle, ...Array<Step>(suffix).fill("same")];
  return { runs: toRuns(all), truncated };
}

/**
 * Finds the shortest edit script between two sequences with Myers' algorithm.
 *
 * @remarks
 * For each number of differences it keeps how far each diagonal got, only for the diagonals
 * that number can reach, so the memory grows with the square of the differences found.
 *
 * @param a - The first sequence.
 * @param b - The second sequence.
 * @param maxCost - The most removed and added items to look for.
 * @returns The steps in order, or null if more than `maxCost` differences are needed.
 */
function shortestEdit(a: readonly string[], b: readonly string[], maxCost: number): Step[] | null {
  const ids = new Map<string, number>();
  const idOf = (item: string): number => {
    let id = ids.get(item);
    if (id === undefined) {
      id = ids.size;
      ids.set(item, id);
    }
    return id;
  };
  const left = Int32Array.from(a, idOf);
  const right = Int32Array.from(b, idOf);
  const n = left.length;
  const m = right.length;
  const limit = Math.min(n + m, Math.max(0, Math.floor(maxCost)));
  const offset = limit + 1;
  const reach = new Int32Array(2 * limit + 3);
  // How far each diagonal from -d - 1 to d + 1 got before step d, for walking back
  const trace: Int32Array[] = [];
  for (let d = 0; d <= limit; d++) {
    trace.push(reach.slice(offset - d - 1, offset + d + 2));
    for (let k = -d; k <= d; k += 2) {
      const down = k === -d || (k !== d && (reach[offset + k - 1] ?? 0) < (reach[offset + k + 1] ?? 0));
      let x = down ? (reach[offset + k + 1] ?? 0) : (reach[offset + k - 1] ?? 0) + 1;
      let y = x - k;
      while (x < n && y < m && left[x] === right[y]) {
        x++;
        y++;
      }
      reach[offset + k] = x;
      if (x >= n && y >= m) return walkBack(trace, n, m);
    }
  }
  return null;
}

/**
 * Walks back through the furthest points of each step, from the end of both sequences to their start.
 *
 * @param trace - How far each diagonal got before each step.
 * @param n - The length of the first sequence.
 * @param m - The length of the second sequence.
 * @returns The steps in order.
 */
function walkBack(trace: readonly Int32Array[], n: number, m: number): Step[] {
  const steps: Step[] = [];
  let x = n;
  let y = m;
  for (let d = trace.length - 1; d >= 0; d--) {
    const reach = trace[d];
    const at = (k: number): number => reach?.[k + d + 1] ?? 0;
    const k = x - y;
    const down = k === -d || (k !== d && at(k - 1) < at(k + 1));
    const previousK = down ? k + 1 : k - 1;
    const previousX = d === 0 ? 0 : at(previousK);
    const previousY = previousX - previousK;
    while (x > previousX && y > previousY) {
      steps.push("same");
      x--;
      y--;
    }
    if (d > 0) steps.push(down ? "added" : "removed");
    x = previousX;
    y = previousY;
  }
  return steps.reverse();
}

/**
 * Joins steps into runs. Between two kept items, all removed items come before all added ones.
 *
 * @param steps - The steps in order.
 * @returns The runs.
 */
function toRuns(steps: readonly Step[]): DiffRun[] {
  const runs: DiffRun[] = [];
  let a = 0;
  let b = 0;
  let index = 0;
  const push = (kind: DiffRun["kind"], count: number): void => {
    if (count === 0) return;
    runs.push({ kind, aStart: a, bStart: b, count });
    if (kind !== "added") a += count;
    if (kind !== "removed") b += count;
  };
  while (index < steps.length) {
    let same = 0;
    while (steps[index] === "same") {
      same++;
      index++;
    }
    push("same", same);
    let removed = 0;
    let added = 0;
    for (; index < steps.length && steps[index] !== "same"; index++) {
      if (steps[index] === "removed") removed++;
      else added++;
    }
    push("removed", removed);
    push("added", added);
  }
  return runs;
}
