/**
 * The fixed text format of the log, the same in the console and in a downloaded log.
 *
 * @remarks
 * Each entry is one line, with its fields in a fixed order and separated by spaces:
 *
 * ```text
 * 2026-12-12T09:15:30.123Z INFO  workspace  3f9a1c2e workspace.tabs Opened invoice.xml {"tab":"t4"}
 * ```
 *
 * The time in UTC, the level, the script, the page load, the part of the extension, the message
 * and, if there are any, the properties as JSON. Line breaks in the message are written as `\n`,
 * so an entry never takes two lines and the log can be read line by line, sorted or searched.
 *
 * @packageDocumentation
 */
import type { LogLevel } from "@logtape/logtape";
import { SCRIPT, type LogEntry } from "./entry";

/** How each level is written: in capitals, all as wide as the widest. */
const LEVEL_LABELS: Readonly<Record<LogLevel, string>> = {
  trace: "TRACE",
  debug: "DEBUG",
  info: "INFO ",
  warning: "WARN ",
  error: "ERROR",
  fatal: "FATAL",
};

/** How wide the column of the script is, so the columns after it line up. */
const SCRIPT_WIDTH = Math.max(...Object.values(SCRIPT).map((script) => script.length));

/**
 * Writes an entry as one line.
 *
 * @param entry - The entry.
 * @returns The line, without a line break at its end.
 */
export function formatEntry(entry: LogEntry): string {
  const message = entry.message.replace(/\r?\n/g, "\\n");
  const properties = Object.keys(entry.properties).length > 0 ? ` ${JSON.stringify(entry.properties)}` : "";
  const columns = [
    new Date(entry.time).toISOString(),
    LEVEL_LABELS[entry.level],
    entry.script.padEnd(SCRIPT_WIDTH),
    entry.session,
    entry.category,
    message,
  ];
  return columns.join(" ") + properties;
}

/** What a downloaded log says about itself in its first lines. */
export interface LogHeader {
  /** The extension's version, such as `1.6.2`. */
  readonly version: string;
  /** The browser it ran in, as its user agent string. */
  readonly browser: string;
  /** When the log was downloaded, in milliseconds since 1970 (UTC). */
  readonly time: number;
}

/**
 * Writes the text of a downloaded log: a few lines about it, each starting with `#`, then one
 * line per entry, oldest first.
 *
 * @param entries - The entries, in any order.
 * @param header - What the first lines say.
 * @returns The text, ending with a line break.
 */
export function formatLog(entries: readonly LogEntry[], header: LogHeader): string {
  const lines = [
    `# Code Language Beautifier ${header.version}`,
    `# Browser: ${header.browser}`,
    `# Downloaded: ${new Date(header.time).toISOString()}`,
    `# Entries: ${String(entries.length)}`,
    "# Columns: time (UTC), level, script, page load, part, message, properties (JSON)",
    ...entries.toSorted((a, b) => a.time - b.time).map(formatEntry),
  ];
  return `${lines.join("\n")}\n`;
}

/**
 * Names a downloaded log after the time it was downloaded, in local time.
 *
 * @param time - When, in milliseconds since 1970 (UTC).
 * @returns For example `code-language-beautifier-2026-12-12-101530.log`.
 */
export function logFileName(time: number): string {
  const date = new Date(time);
  const two = (value: number): string => String(value).padStart(2, "0");
  const day = `${String(date.getFullYear())}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
  return `code-language-beautifier-${day}-${two(date.getHours())}${two(date.getMinutes())}${two(date.getSeconds())}.log`;
}
