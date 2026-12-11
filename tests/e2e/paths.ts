/**
 * Where the end-to-end test finds the samples and writes its output.
 *
 * @packageDocumentation
 */
import path from "node:path"

const ROOT = path.resolve(import.meta.dirname, "..", "..")

/** The folder of the sample files. */
export const SAMPLES_DIR = path.join(ROOT, "samples")

/** The folder for screenshots, copied text and files the test writes. */
export const OUT_DIR = path.join(ROOT, "tests", "out")
