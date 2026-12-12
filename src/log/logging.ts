/**
 * The log of the extension, built on LogTape: how each script starts it, and how a module gets
 * its logger.
 *
 * @remarks
 * A module logs with a logger for its part of the extension:
 *
 * ```ts
 * const log = getLog("workspace", "tabs");
 * log.info("Opened {name}", { name, tab: tab.id });
 * ```
 *
 * Each script calls {@link startLogging} once, with the level the settings page chose. Records
 * below that level cost almost nothing, so logging can stay in the code. Every record that is
 * kept goes to the console of its page in the fixed format of `format.ts`, and into the log on
 * this device (see `log-store.ts`), which the settings page downloads and clears. The content
 * script sends its records to the background script for that, except in private windows, where
 * they stay in the console. The level follows the settings page while a page is open.
 *
 * A new place for records is a LogTape sink, added in {@link createSinks}.
 *
 * @packageDocumentation
 */
import { configureSync, getLogger, type Logger, type LogLevel, type LogRecord, type Sink } from "@logtape/logtape";
import type { Settings } from "../settings/settings";
import { watchSettings } from "../settings/stored-settings";
import { LOG_ENTRIES, type LogEntriesMessage } from "../shared/messages";
import { EntryBatch } from "./batch";
import { createSession, type LogEntry, type LogSource, type Script, toEntry } from "./entry";
import { formatEntry } from "./format";
import { watchInteractions } from "./interactions";
import type { LogThreshold } from "./levels";
import { indexedLogStore } from "./log-store";

/** The first part of the category of every logger of the extension, which LogTape uses to tell them from others. */
export const ROOT_CATEGORY = "beautifier";

/** The method of the console each level is written with, so the console can filter them. */
const CONSOLE_METHODS: Readonly<Record<LogLevel, "debug" | "info" | "warn" | "error">> = {
  trace: "debug",
  debug: "debug",
  info: "info",
  warning: "warn",
  error: "error",
  fatal: "error",
};

/** Where a script keeps its records besides the console. */
export type Keeping = "store" | "send" | "none";

/** The settings of the log: how much it logs, and whether it writes the whole addresses of files. */
export type LogSettings = Pick<Settings, "logLevel" | "logFullAddresses">;

/** How a script starts its log. */
export interface LoggingOptions {
  /** The script. */
  readonly script: Script;
  /** The settings of the log, as the settings page chose them. */
  readonly settings: LogSettings;
  /**
   * Where it keeps its records besides the console: in the log on this device, sent to the
   * background script to keep there, as the content script does, or nowhere, as in private windows.
   */
  readonly keeping: Keeping;
}

/** The log of the running script, once it started. */
interface RunningLog {
  /** The script and page load its entries name. */
  readonly source: LogSource;
  /** Where its records go, by name. */
  readonly sinks: Readonly<Record<string, Sink>>;
  /** The records that wait to be kept, if they are kept. */
  readonly batch: EntryBatch | undefined;
  /** How much it logs now. */
  level: LogThreshold;
  /** Whether it writes the whole addresses of files, or only their names. */
  fullAddresses: boolean;
}

/** The log of this script, once {@link startLogging} was called. */
let running: RunningLog | undefined;

/** The entries other scripts sent, once one did, which wait to be stored. */
let received: EntryBatch | undefined;

/**
 * Returns the logger for a part of the extension.
 *
 * @param category - The part, from the general to the particular, such as `"workspace", "tabs"`.
 * @returns The logger. It logs nothing until the script called {@link startLogging}.
 */
export function getLog(...category: readonly [string, ...string[]]): Logger {
  return getLogger([ROOT_CATEGORY, ...category]);
}

/**
 * Sends entries of the content script to the background script, which keeps them.
 *
 * @param entries - The entries.
 * @returns A promise that settles once the background script has them.
 */
async function sendEntries(entries: readonly LogEntry[]): Promise<void> {
  const message: LogEntriesMessage = { type: LOG_ENTRIES, entries };
  await chrome.runtime.sendMessage(message);
}

/**
 * Turns a record of this script into an entry, with the addresses of files shortened unless
 * the settings keep them whole.
 *
 * @param record - The record.
 * @param source - The script and page load.
 * @returns The entry.
 */
function entryOf(record: LogRecord, source: LogSource): LogEntry {
  return toEntry(record, source, { root: ROOT_CATEGORY, shortenAddresses: running?.fullAddresses !== true });
}

/**
 * Creates the places records go: the console, and the batch that keeps them, if there is one.
 *
 * @param source - The script and page load.
 * @param batch - Where records are kept, if they are.
 * @returns The sinks, by name.
 */
function createSinks(source: LogSource, batch: EntryBatch | undefined): Record<string, Sink> {
  const sinks: Record<string, Sink> = {
    console: (record) => {
      console[CONSOLE_METHODS[record.level]](formatEntry(entryOf(record, source)));
    },
  };
  if (batch) {
    sinks["kept"] = (record) => {
      batch.add(entryOf(record, source));
    };
  }
  return sinks;
}

/**
 * Configures LogTape for the running log at its level.
 *
 * @param log - The running log.
 */
function configure(log: RunningLog): void {
  configureSync({
    reset: true,
    sinks: log.sinks,
    loggers: [
      { category: [ROOT_CATEGORY], sinks: Object.keys(log.sinks), lowestLevel: log.level === "off" ? null : log.level },
      // LogTape reports its own problems here, such as a sink that throws
      { category: ["logtape", "meta"], sinks: ["console"], lowestLevel: "warning" },
    ],
  });
}

/**
 * Logs errors of the extension's scripts that nothing else caught, which would otherwise only
 * show in the console.
 *
 * @param log - The logger to log them with.
 */
function watchErrors(log: Logger): void {
  const ownScripts = chrome.runtime.getURL("");
  globalThis.addEventListener("error", (event: ErrorEvent) => {
    const { filename: file, lineno: line, colno: column } = event;
    // A local XHTML file can run scripts of its own, whose errors are not the extension's
    if (file && !file.startsWith(ownScripts)) return;
    log.error("Uncaught {error}", { error: event.error ?? event.message, file, line, column });
  });
  globalThis.addEventListener("unhandledrejection", (event: PromiseRejectionEvent) => {
    log.error("Unhandled rejection {error}", { error: event.reason });
  });
}

/**
 * Starts the log of this script: configures LogTape, logs uncaught errors and, on a page, what
 * the user does there, and follows the settings of the log the settings page chooses.
 *
 * @param options - The script, the settings of the log, and where it keeps its records.
 */
export function startLogging(options: LoggingOptions): void {
  if (running) {
    applyLogSettings(options.settings);
    return;
  }
  const { logLevel: level, logFullAddresses: fullAddresses } = options.settings;
  const source: LogSource = { script: options.script, session: createSession() };
  const batch =
    options.keeping === "none"
      ? undefined
      : new EntryBatch(options.keeping === "store" ? indexedLogStore.add : sendEntries);
  const log: RunningLog = { source, sinks: createSinks(source, batch), batch, level, fullAddresses };
  running = log;
  configure(log);
  watchErrors(getLog("errors"));
  watchSettings(applyLogSettings);
  if (typeof document !== "undefined") {
    watchInteractions(document, getLog("ui"));
    // The batch is handed on before the page goes, as its timer may not run again
    globalThis.addEventListener("pagehide", () => void flushLog());
  }
  getLog(options.script).info("Started {script} {version} with level {level}", {
    script: options.script,
    version: chrome.runtime.getManifest().version,
    level,
    fullAddresses,
    keeping: options.keeping,
    browser: navigator.userAgent,
  });
}

/**
 * Changes how much this script logs, and whether it writes the whole addresses of files.
 *
 * @param settings - The new settings of the log.
 */
export function applyLogSettings(settings: LogSettings): void {
  if (!running) return;
  const log = getLog(running.source.script);
  if (running.fullAddresses !== settings.logFullAddresses) {
    running.fullAddresses = settings.logFullAddresses;
    log.info("Full addresses of files in the log: {fullAddresses}", { fullAddresses: settings.logFullAddresses });
  }
  if (running.level === settings.logLevel) return;
  const before = running.level;
  running.level = settings.logLevel;
  configure(running);
  log.info("Log level changed from {before} to {level}", { before, level: settings.logLevel });
}

/**
 * Stores entries another script sent, as the background script does for the content script.
 * They were filtered by the level of the script that sent them, and are stored also before
 * this script started its own log, as when the message woke the background script.
 *
 * @param entries - The entries.
 */
export function keepEntries(entries: readonly LogEntry[]): void {
  received ??= new EntryBatch(indexedLogStore.add);
  for (const entry of entries) received.add(entry);
}

/**
 * Hands on the records of this script that wait to be kept, such as before the log is read.
 *
 * @returns A promise that settles once they are kept.
 */
export async function flushLog(): Promise<void> {
  await Promise.all([running?.batch?.flush(), received?.flush()]);
}
