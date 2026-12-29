import { type LogEntry, readEntry } from "../log/entry";
import type { OpenFilesIn } from "../settings/settings";
import { nameOfAddress } from "./address";
import { isFiniteNumber, isNonEmptyString, isObject, isString } from "./guards";

/** The page of the workspace, within the extension. */
export const WORKSPACE_PAGE = "workspace.html";

/** Asks an open workspace to come to the front. It answers true. */
export const FOCUS_WORKSPACE = { type: "focus-workspace" } as const;

/** Tells the background script that a workspace has started and answers {@link FOCUS_WORKSPACE} from now on. */
export const WORKSPACE_STARTED = { type: "workspace-started" } as const;

/** The type of the message that asks to open a local file in the workspace. */
export const OPEN_IN_WORKSPACE = "open-in-workspace";

/** The start of the keys that requests to open a file wait under, in session storage, until the workspace takes them. */
export const OPEN_REQUEST_PREFIX = "open-request:";

/**
 * The background script's answer to a request without the file's text when the workspace can't
 * read files by their address, as in Firefox. The content script then sends the text along.
 */
export const NEEDS_TEXT = "needs-text";

/** Added to a file's address, it opens the file in its own browser tab even when files open in the workspace. */
export const STANDALONE_HASH = "#standalone";

/**
 * The type of the message the content script sends its entries of the log in. Only the
 * background script can store them, see `log/log-store.ts`. It answers true.
 */
export const LOG_ENTRIES = "log-entries";

/** Entries of the log of the content script, for the background script to store. */
export interface LogEntriesMessage {
  /** Tells this message apart from the others the background script gets. */
  readonly type: typeof LOG_ENTRIES;
  /** The entries, oldest first. */
  readonly entries: readonly LogEntry[];
}

/** What the workspace has to be told about the response of a web server, as it never asks the server itself. */
export interface ResponseDetails {
  /** The name of the language it is written in, such as `JSON`, as its name often has no extension. */
  readonly language: string;
  /** When the browser asked the server for it, in milliseconds since 1970. */
  readonly takenAt: number;
  /** Whether its text was rebuilt from what the browser read, as that of XML in Edge and Chrome. */
  readonly isRebuilt: boolean;
}

/** Asks to open a local file or a response in the workspace. The content script sends it, the background script keeps it. */
export interface OpenRequest {
  /** Tells this message apart from the others the background script gets. */
  readonly type: typeof OPEN_IN_WORKSPACE;
  /**
   * The file's address, without a hash, such as `file:///C:/data/invoice.xml`. That of a response
   * is only host and path, as what follows can hold a password or a key.
   */
  readonly url: string;
  /** The file's name, such as `invoice.xml`. */
  readonly name: string;
  /**
   * The file's text, where the content script knows it exactly. The workspace uses it when it
   * can't read the file by its address, as in Firefox. A response always has it.
   */
  readonly text?: string;
  /** What else there is to know about a response. Missing for local files. */
  readonly response?: ResponseDetails;
}

/**
 * Tells whether a message is of a type, such as {@link FOCUS_WORKSPACE}.
 *
 * @param message - The message.
 * @param kind - A message of the type.
 * @returns Whether it is.
 */
export function isMessageLike(message: unknown, kind: { readonly type: string }): boolean {
  return isObject(message) && message["type"] === kind.type;
}

/**
 * Tells whether a message asks the workspace to come to the front.
 *
 * @param message - The message.
 * @returns Whether it does.
 */
export function isFocusRequest(message: unknown): boolean {
  return isMessageLike(message, FOCUS_WORKSPACE);
}

/**
 * Reads what a request says about a response.
 *
 * @param details - The details, as sent or as kept in storage.
 * @returns The details, or undefined if they are not well-formed.
 */
function readResponseDetails(details: unknown): ResponseDetails | undefined {
  if (!isObject(details)) return undefined;
  const { language, takenAt, isRebuilt } = details;
  if (!isNonEmptyString(language) || !isFiniteNumber(takenAt)) return undefined;
  return { language, takenAt, isRebuilt: isRebuilt === true };
}

/** A web address of only host and path. */
const RESPONSE_ADDRESS = /^https?:\/\/[^?#]+$/;

/**
 * Reads a request to open a file or a response, as sent or as kept in storage.
 *
 * @param message - The message.
 * @returns The request, or undefined if the message is not a well-formed request for a local file,
 *   or for a response with its text and its details.
 */
export function readOpenRequest(message: unknown): OpenRequest | undefined {
  if (!isObject(message)) return undefined;
  const { type, url, name, text } = message;
  if (type === OPEN_IN_WORKSPACE && isString(url) && RESPONSE_ADDRESS.test(url)) {
    const response = readResponseDetails(message["response"]);
    return isNonEmptyString(name) && isString(text) && response ? { type, url, name, text, response } : undefined;
  }
  const isLocalFile = isString(url) && url.startsWith("file:") && !url.includes("#");
  const hasName = isString(name) && name.trim() !== "";
  if (type !== OPEN_IN_WORKSPACE || !isLocalFile || !hasName) return undefined;
  if (text === undefined) return { type, url, name };
  return isString(text) ? { type, url, name, text } : undefined;
}

/** How the addresses the content script runs on start in manifest.json, followed by the end of the file's name. */
const ANY_LOCAL_FILE = "file:///*";

/** A local file that a browser tab opens, as the background script sees it in the tab's address. */
export interface FileAddress {
  /** The request to open the file in the workspace. */
  readonly request: OpenRequest;
  /** The hash of the address, such as {@link STANDALONE_HASH}, or an empty string. */
  readonly hash: string;
}

/**
 * Reads the local file a browser tab opens from the tab's address.
 *
 * @param address - The address, such as `file:///C:/data/invoice.xml`.
 * @param matches - The addresses the content script runs on, as manifest.json lists them, such as `file:///*.xml`.
 * @returns The file, or undefined if the content script doesn't run on the address.
 */
export function readFileAddress(address: string, matches: readonly string[]): FileAddress | undefined {
  const hashStart = address.includes("#") ? address.indexOf("#") : address.length;
  const url = address.slice(0, hashStart);
  const isShown = matches.some(
    (match) => match.startsWith(ANY_LOCAL_FILE) && url.endsWith(match.slice(ANY_LOCAL_FILE.length)),
  );
  if (!isShown || !URL.canParse(url)) return undefined;
  const name = nameOfAddress(new URL(url));
  const request = readOpenRequest({ type: OPEN_IN_WORKSPACE, url, name });
  return request && { request, hash: address.slice(hashStart) };
}

/**
 * Tells whether a file goes to the workspace as soon as it opens, before it is shown in its own tab.
 *
 * @param openFilesIn - Where the settings say local files open.
 * @param isPrivate - Whether the file is open in a private window, whose files never leave it.
 * @param hash - The hash of the file's address, which is {@link STANDALONE_HASH} when the workspace opened it in a tab of its own.
 * @param cameBack - Whether the page was reached with the browser's Back or Forward button,
 *   such as from the workspace that opened in the file's tab. The file stays in its tab then.
 * @returns Whether it goes to the workspace.
 */
export function opensInWorkspace(
  openFilesIn: OpenFilesIn,
  isPrivate: boolean,
  hash: string,
  cameBack: boolean,
): boolean {
  return openFilesIn === "workspace" && !isPrivate && hash !== STANDALONE_HASH && !cameBack;
}

/**
 * Reads the entries of the log the content script sent.
 *
 * @param message - The message.
 * @returns The well-formed entries, or undefined if the message doesn't carry entries of the log.
 */
export function readLogEntries(message: unknown): LogEntry[] | undefined {
  if (!isObject(message) || message["type"] !== LOG_ENTRIES || !Array.isArray(message["entries"])) return undefined;
  return message["entries"].flatMap((entry: unknown) => readEntry(entry) ?? []);
}
