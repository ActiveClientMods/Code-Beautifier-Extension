/**
 * Prints the size report as tables, and tells what is over the limits.
 *
 * @packageDocumentation
 */
import type { ClassSize, FileSize, FunctionSize, Sizes } from "./measure";

/** Above these, a file, class or function is flagged as too big or too complex. */
export const LIMITS = {
  fileLines: 400,
  classLines: 300,
  functionLines: 40,
  complexity: 10,
  nesting: 4,
  parameters: 4,
} as const;

/** How to print the report. */
export interface PrintOptions {
  /** How many of the largest files, classes and functions to list. */
  readonly top: number;
  /** Whether functions are listed by complexity instead of size. */
  readonly byComplexity: boolean;
}

/** A cell of a table: text goes to the left, numbers to the right. */
type Cell = string | number;

/**
 * Tells what a file is over the limits for.
 *
 * @param file - The file.
 * @returns The reasons, or none.
 */
function fileIssues(file: FileSize): string[] {
  return file.code > LIMITS.fileLines ? [`${String(file.code)} lines of code`] : [];
}

/**
 * Tells what a class is over the limits for.
 *
 * @param size - The class.
 * @returns The reasons, or none.
 */
function classIssues(size: ClassSize): string[] {
  const issues: string[] = [];
  if (size.code > LIMITS.classLines) issues.push(`${String(size.code)} lines of code`);
  if (size.groups.length > 1) issues.push(`${String(size.groups.length)} groups of methods`);
  return issues;
}

/**
 * Tells what a function is over the limits for.
 *
 * @param size - The function.
 * @returns The reasons, or none.
 */
function functionIssues(size: FunctionSize): string[] {
  const issues: string[] = [];
  if (size.code > LIMITS.functionLines) issues.push(`${String(size.code)} lines of code`);
  if (size.complexity > LIMITS.complexity) issues.push(`complexity ${String(size.complexity)}`);
  if (size.nesting > LIMITS.nesting) issues.push(`nested ${String(size.nesting)} deep`);
  if (size.parameters > LIMITS.parameters) issues.push(`${String(size.parameters)} parameters`);
  return issues;
}

/**
 * Returns where a class or function is, as editors link it.
 *
 * @param size - The class or function.
 * @returns Its name, file and line, such as `SearchBox  src/view/search/search-box.ts:83`.
 */
function placeOf(size: ClassSize | FunctionSize): string {
  return `${size.name}  ${size.file}:${String(size.line)}`;
}

/**
 * Prints a table with its columns aligned.
 *
 * @param title - The heading above it.
 * @param header - The names of the columns.
 * @param rows - The rows.
 */
function printTable(title: string, header: readonly string[], rows: readonly (readonly Cell[])[]): void {
  console.log(`\n${title}\n`);
  const isNumber = header.map((_, column) => rows.some((row) => typeof row[column] === "number"));
  const cells = [header, ...rows].map((row) =>
    row.map((cell) => (typeof cell === "number" ? cell.toLocaleString("en") : cell)),
  );
  const widths = header.map((_, column) => Math.max(...cells.map((row) => row[column]?.length ?? 0)));
  for (const row of cells) {
    const aligned = row.map((cell, column) =>
      isNumber[column] ? cell.padStart(widths[column] ?? 0) : cell.padEnd(widths[column] ?? 0),
    );
    console.log(`  ${aligned.join("  ").trimEnd()}`);
  }
}

/**
 * Marks a row that is over a limit.
 *
 * @param issues - What it is over the limits for.
 * @returns `!` if it is over one.
 */
function flag(issues: readonly string[]): string {
  return issues.length > 0 ? "!" : "";
}

/**
 * Prints the largest files, classes and functions.
 *
 * @param sizes - What was measured, each list sorted the way it is shown.
 * @param options - How many to list and how functions are sorted.
 */
function printLargest(sizes: Sizes, options: PrintOptions): void {
  const { top, byComplexity } = options;
  printTable(
    `Largest files (flagged over ${String(LIMITS.fileLines)} lines of code)`,
    ["", "code", "comments", "lines", "file"],
    sizes.files.slice(0, top).map((file) => [flag(fileIssues(file)), file.code, file.comments, file.lines, file.file]),
  );
  printTable(
    `Largest classes (flagged over ${String(LIMITS.classLines)} lines of code, or with methods in more than one group)`,
    ["", "code", "methods", "fields", "groups", "class"],
    sizes.classes
      .slice(0, top)
      .map((each) => [
        flag(classIssues(each)),
        each.code,
        each.methods,
        each.fields,
        each.groups.length,
        placeOf(each),
      ]),
  );
  const limits = `over ${String(LIMITS.functionLines)} lines of code, complexity ${String(LIMITS.complexity)}, nesting ${String(LIMITS.nesting)} or ${String(LIMITS.parameters)} parameters`;
  printTable(
    `${byComplexity ? "Most complex" : "Largest"} functions (flagged ${limits})`,
    ["", "code", "complexity", "nesting", "params", "function"],
    sizes.functions
      .slice(0, top)
      .map((each) => [
        flag(functionIssues(each)),
        each.code,
        each.complexity,
        each.nesting,
        each.parameters,
        placeOf(each),
      ]),
  );
}

/**
 * Prints everything over the limits, and the groups of the classes whose methods fall apart.
 *
 * @param sizes - What was measured.
 */
function printFlagged(sizes: Sizes): void {
  const flagged = [
    ...sizes.files.map((file) => ({ what: file.file, issues: fileIssues(file) })),
    ...sizes.classes.map((each) => ({ what: `class ${placeOf(each)}`, issues: classIssues(each) })),
    ...sizes.functions.map((each) => ({ what: placeOf(each), issues: functionIssues(each) })),
  ].filter((item) => item.issues.length > 0);
  console.log(`\nOver the limits: ${String(flagged.length)}\n`);
  for (const item of flagged) console.log(`  ${item.what}: ${item.issues.join(", ")}`);
  const split = sizes.classes.filter((each) => each.groups.length > 1);
  if (split.length === 0) return;
  console.log("\nClasses whose methods fall into groups that share no field and call no method of another group\n");
  for (const each of split) {
    console.log(`  ${placeOf(each)}`);
    for (const group of each.groups) console.log(`    - ${group.join(", ")}`);
    if (each.stateless.length > 0) console.log(`    use no field: ${each.stateless.join(", ")}`);
  }
}

/**
 * Prints the report: the totals, the largest files, classes and functions, and everything over
 * the limits.
 *
 * @param sizes - What was measured.
 * @param options - How many to list and how functions are sorted.
 */
export function printReport(sizes: Sizes, options: PrintOptions): void {
  const sorted: Sizes = {
    files: [...sizes.files].sort((a, b) => b.code - a.code),
    classes: [...sizes.classes].sort((a, b) => b.code - a.code),
    functions: [...sizes.functions].sort((a, b) =>
      options.byComplexity ? b.complexity - a.complexity || b.code - a.code : b.code - a.code,
    ),
  };
  const total = sorted.files.reduce((sum, file) => sum + file.code, 0);
  console.log(`${String(sorted.files.length)} files, ${total.toLocaleString("en")} lines of code`);
  printLargest(sorted, options);
  printFlagged(sorted);
}
