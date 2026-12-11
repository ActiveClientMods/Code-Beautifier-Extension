/**
 * The outcome of every check of the end-to-end test.
 *
 * @packageDocumentation
 */
import { OUT_DIR } from "./paths.ts"

/** The outcome of one check. */
interface CheckResult {
  file: string
  name: string
  ok: boolean
}

/** Collects the outcome of every check and prints failures as they happen. */
export class Report {
  readonly #results: CheckResult[] = []

  /**
   * Records one check.
   *
   * @param file - The sample the check ran on.
   * @param name - What was checked.
   * @param ok - Whether it passed.
   * @param detail - Printed when it failed.
   */
  check(file: string, name: string, ok: boolean, detail = ""): void {
    this.#results.push({ file, name, ok })
    if (!ok) console.log(`    FAIL ${name}${detail ? `: ${detail}` : ""}`)
  }

  /**
   * Prints how many checks passed and which files failed.
   *
   * @returns Whether every check passed.
   */
  summarize(): boolean {
    const failed = this.#results.filter((result) => !result.ok)
    const files = new Map<string, boolean>()
    for (const { file, ok } of this.#results) files.set(file, (files.get(file) ?? true) && ok)
    console.log(
      `\n${this.#results.length - failed.length}/${this.#results.length} checks passed in ${files.size} file${files.size === 1 ? "" : "s"}.`,
    )
    for (const [file, ok] of files) if (!ok) console.log(`  FAILED: ${file}`)
    console.log(`Screenshots and copied output: ${OUT_DIR}`)
    return failed.length === 0
  }
}
