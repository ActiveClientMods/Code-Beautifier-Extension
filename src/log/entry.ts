/**
 * The entries of the log: what each one holds, and how a record of LogTape becomes one.
 *
 * @remarks
 * An entry holds only plain values, so it can be stored in IndexedDB, sent from the content
 * script to the background script, and written as one line of text. Every script writes the
 * same fields, so the log of a session reads the same whichever page it came from.
 *
 * @packageDocumentation
 */
import type { LogLevel, LogRecord } from "@logtape/logtape";
import { isFiniteNumber, isObject, isString, oneOf, pickValid, type Schema } from "../shared/guards";

/** The scripts of the extension, as their entries name them. */
export const SCRIPT = {
  content: "content",
  background: "background",
  options: "options",
  workspace: "workspace",
} as const;

/** A script of the extension: the content script, the background script, or one of its pages. */
export type Script = (typeof SCRIPT)[keyof typeof SCRIPT];

/** The severities of the records, from the least severe to the most, as LogTape has them. */
export const LOG_LEVELS: readonly LogLevel[] = ["trace", "debug", "info", "warning", "error", "fatal"];

/** Texts longer than this many characters are cut, so one entry never fills the log. */
export const MAX_TEXT_LENGTH = 1000;

/** How deep objects in the properties of an entry are kept. Deeper ones are left out. */
const MAX_DEPTH = 4;

/** Where an entry comes from: the script, and the page load within it. */
export interface LogSource {
  /** The script that wrote the entry. */
  readonly script: Script;
  /**
   * A short random name for the page load or the run of the background script, such as
   * `3f9a1c2e`. It tells the entries of two files open at the same time apart.
   */
  readonly session: string;
}

/** One entry of the log. */
export interface LogEntry extends LogSource {
  /** When it was written, in milliseconds since 1970 (UTC). */
  readonly time: number;
  /** How severe it is. */
  readonly level: LogLevel;
  /** The part of the extension that wrote it, such as `workspace.tabs`. */
  readonly category: string;
  /** What happened, with the values already in place, such as `Opened invoice.xml`. */
  readonly message: string;
  /** The values that belong to it, such as the name of a button, as plain JSON values. */
  readonly properties: Readonly<Record<string, unknown>>;
}

/**
 * Makes a short random name for a page load, such as `3f9a1c2e`.
 *
 * @returns Eight hexadecimal digits.
 */
export function createSession(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * Cuts a text to {@link MAX_TEXT_LENGTH} characters.
 *
 * @param text - The text.
 * @returns The text, or its start followed by how many characters were cut.
 */
function cut(text: string): string {
  if (text.length <= MAX_TEXT_LENGTH) return text;
  return `${text.slice(0, MAX_TEXT_LENGTH)}… (${String(text.length - MAX_TEXT_LENGTH)} more)`;
}

/** The addresses of local files, such as `file:///C:/Users/anna/invoice.xml`. */
const FILE_URL = /\bfile:\/\/[^\s"'<>]*/gi;

/** Paths of Windows, such as `C:\Users\anna\invoice.xml` or `\\server\share\invoice.xml`. */
const WINDOWS_PATH = /(?:\b[A-Za-z]:|\\\\[^\s"'<>\\]+)\\[^\s"'<>]*/g;

/** The addresses of web pages, such as `https://api.example.com/users?key=abc`, in their parts. */
const WEB_URL = /\b(https?:\/\/)([^\s"'<>/?#]*)([^\s"'<>?#]*)[^\s"'<>]*/gi;

/**
 * Takes out of the web addresses in a text what can hold a password or a key: the part before
 * an `@`, and everything from `?` or `#` on.
 *
 * @param text - The text.
 * @returns The text, with `https://api.example.com/users?key=abc` written as `https://api.example.com/users`.
 */
export function withoutSecrets(text: string): string {
  return text.replace(
    WEB_URL,
    (_url, scheme: string, host: string, path: string) => `${scheme}${lastPart(host, "@")}${path}`,
  );
}

/**
 * Returns what follows the last separator of an address or a path: the file's name.
 *
 * @param address - The address or path.
 * @param separator - The separator, `/` or `\`.
 * @returns The name, or an empty text for a folder.
 */
function lastPart(address: string, separator: string): string {
  return address.slice(address.lastIndexOf(separator) + 1);
}

/**
 * Shortens the addresses and paths in a text to the name at their end, so the folders of local
 * files, which may name the user, and the hosts of web addresses stay out of the log.
 *
 * @param text - The text, without secrets, see {@link withoutSecrets}.
 * @returns The text, with `file:///C:/Users/anna/invoice.xml` written as `file:///…/invoice.xml`,
 *   `C:\Users\anna\invoice.xml` as `…\invoice.xml` and `https://api.example.com/v1/users` as `https://…/users`.
 */
export function shortenAddresses(text: string): string {
  return text
    .replace(FILE_URL, (url) => `file:///…/${lastPart(url, "/")}`)
    .replace(WEB_URL, (_url, scheme: string, _host, path: string) => `${scheme}…/${lastPart(path, "/")}`)
    .replace(WINDOWS_PATH, (path) => `…\\${lastPart(path, "\\")}`);
}

/** How the texts of an entry are written. */
export interface EntryOptions {
  /** The first part of every category of the extension, which the entry leaves out. */
  readonly root: string;
  /** Whether addresses and paths are shortened to the name at their end, see {@link shortenAddresses}. */
  readonly shortenAddresses: boolean;
}

/**
 * Turns a value into plain JSON values that can be stored and sent: errors become their name,
 * message and stack, long texts are cut, and what JSON can't hold is left out.
 *
 * @param value - The value.
 * @param write - Writes each text, such as by cutting it. Texts are cut to {@link MAX_TEXT_LENGTH} characters by default.
 * @param depth - How deep the value is within the properties.
 * @returns The plain value, or undefined to leave it out.
 */
export function toPlain(value: unknown, write: (text: string) => string = cut, depth = 0): unknown {
  if (value === null || typeof value === "boolean") return value;
  if (typeof value === "number") return Number.isFinite(value) ? value : String(value);
  if (typeof value === "string") return write(value);
  if (typeof value === "bigint") return value.toString();
  if (value instanceof Error) {
    return { name: value.name, message: write(value.message), ...(value.stack ? { stack: write(value.stack) } : {}) };
  }
  if (typeof value !== "object" || depth >= MAX_DEPTH) return undefined;
  if (typeof Element !== "undefined" && value instanceof Element) return `<${value.localName}>`;
  if (Array.isArray(value)) return value.map((item: unknown) => toPlain(item, write, depth + 1) ?? null);
  const plain: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    const kept = toPlain(item, write, depth + 1);
    if (kept !== undefined) plain[key] = kept;
  }
  return plain;
}

/**
 * Writes a value that stands in a message: texts as they are, errors as their name and
 * message, other values as JSON.
 *
 * @param value - The value.
 * @returns The value as text.
 */
function valueText(value: unknown): string {
  if (typeof value === "string") return value;
  if (value instanceof Error) return `${value.name}: ${value.message}`;
  return JSON.stringify(toPlain(value, String) ?? null);
}

/**
 * Writes the message of a record with its values in place.
 *
 * @param parts - The parts of the message: texts, with a value between each two.
 * @param write - Writes the message, such as by cutting it.
 * @returns The message.
 */
function messageText(parts: readonly unknown[], write: (text: string) => string): string {
  return write(parts.map((part, index) => (index % 2 === 0 ? String(part) : valueText(part))).join(""));
}

/**
 * Turns a record of LogTape into an entry of the log.
 *
 * @param record - The record.
 * @param source - The script and page load that wrote it.
 * @param options - The root of the categories, and whether addresses of files are shortened.
 * @returns The entry.
 */
export function toEntry(record: LogRecord, source: LogSource, options: EntryOptions): LogEntry {
  const category = record.category[0] === options.root ? record.category.slice(1) : record.category;
  const write = (text: string): string => {
    const safe = withoutSecrets(text);
    return cut(options.shortenAddresses ? shortenAddresses(safe) : safe);
  };
  const properties = toPlain(record.properties, write);
  return {
    time: record.timestamp,
    level: record.level,
    script: source.script,
    session: source.session,
    category: category.join("."),
    message: messageText(record.message, write),
    properties: isObject(properties) ? properties : {},
  };
}

/** The check of each field of an entry. */
const ENTRY: Schema<LogEntry> = {
  time: isFiniteNumber,
  level: oneOf(LOG_LEVELS),
  script: oneOf<Script>(Object.values(SCRIPT)),
  session: isString,
  category: isString,
  message: isString,
  properties: isObject,
};

/**
 * Reads an entry, as sent from the content script or as stored.
 *
 * @param value - The value.
 * @returns The entry, or undefined if a field is missing or not what it should be.
 */
export function readEntry(value: unknown): LogEntry | undefined {
  const valid = pickValid(value, ENTRY);
  const isComplete = Object.keys(ENTRY).every((key) => Object.hasOwn(valid, key));
  return isComplete ? { ...(valid as LogEntry), message: cut((valid as LogEntry).message) } : undefined;
}
