/**
 * Saves the log as a text file, with the browser's downloads, as the settings page offers.
 *
 * @remarks
 * An extension can't write files on the disk itself. The log is kept in IndexedDB and written
 * out as a `.log` file, in the format of `format.ts`, only when the user asks for it.
 *
 * @packageDocumentation
 */
import { formatLog, logFileName } from "./format";
import { indexedLogStore } from "./log-store";
import { flushLog } from "./logging";

/** How long the address of a downloaded log stays valid, in milliseconds, so the download can read it. */
const URL_LIFETIME_MS = 60_000;

/**
 * Saves every entry of the log as a text file in the browser's downloads, oldest first.
 *
 * @returns How many entries the file holds.
 */
export async function downloadLog(): Promise<number> {
  await flushLog();
  const entries = await indexedLogStore.read();
  const time = Date.now();
  const text = formatLog(entries, {
    version: chrome.runtime.getManifest().version,
    browser: navigator.userAgent,
    time,
  });
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
  const link = document.body.appendChild(document.createElement("a"));
  link.href = url;
  link.download = logFileName(time);
  link.click();
  link.remove();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, URL_LIFETIME_MS);
  return entries.length;
}

/**
 * Deletes every entry of the log, also those that wait to be stored.
 *
 * @returns A promise that settles once the log is empty.
 */
export async function clearLog(): Promise<void> {
  await flushLog();
  await indexedLogStore.clear();
}

/**
 * Counts the entries of the log, also those that wait to be stored.
 *
 * @returns The number of entries, or 0 if the log can't be read.
 */
export async function countLog(): Promise<number> {
  await flushLog();
  return indexedLogStore.count().catch(() => 0);
}
