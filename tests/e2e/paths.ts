/**
 * Where the end-to-end test finds the samples and writes its output.
 *
 * @packageDocumentation
 */
import path from "node:path";
import { pathToFileURL } from "node:url";

/**
 * The folder of the project. On Windows its drive letter is in upper case, as browsers write it
 * in the address of a local file, so the addresses the test builds match the ones the pages show,
 * however the folder was spelt when the test started.
 */
const ROOT = path.resolve(import.meta.dirname, "..", "..").replace(/^[a-z](?=:)/, (drive) => drive.toUpperCase());

/** The folder of the sample files. */
export const SAMPLES_DIR = path.join(ROOT, "samples");

const { E2E_OUT_DIR: chosenDir = "" } = process.env;

/**
 * The folder for screenshots, copied text and files the test writes. `E2E_OUT_DIR` names another
 * one, so runs in several browsers at the same time don't write over each other. The folder is
 * emptied first, so an empty name must not stand for the current folder.
 */
export const OUT_DIR = chosenDir === "" ? path.join(ROOT, "tests", "out") : path.resolve(chosenDir);

/**
 * Gives the address of a sample, as the browser opens it.
 *
 * @param file - The file name of the sample.
 * @returns Its `file:` URL.
 */
export function sampleUrl(file: string): string {
  return pathToFileURL(path.join(SAMPLES_DIR, file)).href;
}
