/**
 * Reports how big the project's TypeScript is, to find files, classes and functions that grew
 * too big. Run it with `bun run size`, or `bun scripts/code-size.ts [options] [paths]`.
 *
 * @remarks
 * Lines of code are lines with code on them: blank lines and comments do not count. For each
 * function it also tells its complexity, which is 1 plus the number of branches (`if`, `?:`,
 * loops, `case`, `catch`, `&&`, `||` and `??`), how deeply its branches nest and how many
 * parameters it takes. A function's lines and branches are its own: a callback without a name
 * counts as part of it, a function it names inside is listed on its own.
 *
 * For each class it tells how its methods hang together (see `code-size/cohesion.ts`). A class
 * whose methods form one group does one thing, however long it is. A class with several groups
 * holds parts that could stand on their own, and the groups show where it would split.
 *
 * Options:
 * - `paths`: only files whose path starts with one of them, such as `src` or `src/view`.
 * - `--top <n>`: how many of the largest files, classes and functions to list, 15 by default.
 * - `--sort complexity`: list functions by complexity instead of by size.
 * - `--json`: print everything measured as JSON instead.
 *
 * Generated files and type declarations are left out.
 *
 * @packageDocumentation
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { parseArgs } from "node:util";
import { measure, type Sizes } from "./code-size/measure";
import { printReport } from "./code-size/print";

/** Generated files, which nobody keeps small by hand. */
const GENERATED = ["src/paraglide/"];

/**
 * Lists the TypeScript files of the project that git knows of and does not ignore.
 *
 * @param paths - Only files whose path starts with one of these, or every file if there are none.
 * @returns The paths, with forward slashes, without generated files and type declarations.
 */
function listFiles(paths: readonly string[]): string[] {
  const output = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", "*.ts"], {
    encoding: "utf8",
  });
  const prefixes = paths.map((each) => each.replaceAll("\\", "/").replace(/^\.\//, ""));
  return output
    .split("\n")
    .filter((file) => file !== "" && !file.endsWith(".d.ts") && fs.existsSync(file))
    .filter((file) => !GENERATED.some((generated) => file.startsWith(generated)))
    .filter((file) => prefixes.length === 0 || prefixes.some((prefix) => file.startsWith(prefix)));
}

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    top: { type: "string", default: "15" },
    sort: { type: "string", default: "size" },
    json: { type: "boolean", default: false },
  },
});
const sizes: Sizes = { files: [], classes: [], functions: [] };
for (const file of listFiles(positionals)) measure(file, sizes);
if (values.json) console.log(JSON.stringify(sizes, null, 2));
else printReport(sizes, { top: Number(values.top), byComplexity: values.sort === "complexity" });
