import { decodeFile } from "../core/decode";
import { FIREFOX_ERROR_NAMESPACE } from "./nodes";
import { parseFirefoxReport, readablePart } from "./parse-error";

/** What a reader takes out of the page. */
export interface PageContent {
  /** The top-level nodes: processing instructions, comments, the doctype and the root element. */
  readonly nodes: Node[];
  /** The exact text of the file. Only known for files the browser shows as plain text. */
  readonly rawText: string | null;
  /** The `<?xml ...?>` declaration, or an empty string if the file has none. */
  readonly declaration: string;
}

/**
 * Takes the XML the browser has parsed out of the page and empties the page.
 *
 * @remarks
 * There is one reader for each way a browser presents a file.
 */
interface PageReader {
  /**
   * Returns whether this reader understands the page.
   *
   * @param page - The page the content script runs in.
   * @returns Whether {@link PageReader.read} can be used on it.
   */
  canRead(page: Document): boolean;

  /**
   * Takes the content out of the page and leaves the page empty.
   *
   * @param page - The page the content script runs in.
   * @returns What the browser parsed.
   */
  read(page: Document): PageContent;
}

/** The `<?xml ...?>` declaration at the start of a file. `\s` also skips a byte order mark. */
const DECLARATION_PATTERN = /^\s*(<\?xml\s[^?]*\?>)/;

/**
 * Reads files the browser shows as plain text by parsing their text.
 *
 * @remarks
 * Only happens for file types the browser does not treat as XML, when they are added to
 * the `matches` in manifest.json.
 */
class PlainTextReader implements PageReader {
  /**
   * Returns whether the browser shows the page as plain text.
   *
   * @param page - The page.
   * @returns Whether the page is plain text.
   */
  canRead(page: Document): boolean {
    return page.contentType === "text/plain";
  }

  /**
   * Parses the text of the page.
   *
   * @param page - The page.
   * @returns The parsed nodes and the exact text.
   */
  read(page: Document): PageContent {
    const rawText = page.body.textContent;
    page.replaceChildren();
    return parseXmlText(rawText);
  }
}

/**
 * Reads a file that is not well-formed in Firefox, which shows only an empty error report.
 *
 * @remarks
 * Firefox replaces the whole document with a `parsererror` element, without the part of the
 * file before the error and without the message, which only goes to the console. So the text
 * of the file is read again and parsed, which gives a report with the message and where the
 * error is. The part before the error is parsed on its own, so the view shows it as in Chromium.
 * The response of a server is not read again, so there only the report is left.
 */
class FirefoxErrorReader implements PageReader {
  /**
   * Returns whether the page is Firefox's report on a file that is not well-formed.
   *
   * @param page - The page.
   * @returns Whether the page is that report.
   */
  canRead(page: Document): boolean {
    return page.documentElement.namespaceURI === FIREFOX_ERROR_NAMESPACE;
  }

  /**
   * Reads the file again and parses its text, and the part before the error.
   *
   * @param page - The page.
   * @returns The report followed by the nodes before the error, and the text of the file if it
   *   could be read.
   */
  read(page: Document): PageContent {
    const rawText = requestAsPage(page.location.href, "utf-8");
    if (rawText === null) {
      const report = page.documentElement;
      page.replaceChildren();
      return { nodes: [report], rawText: null, declaration: "" };
    }
    page.replaceChildren();
    return parseXmlText(rawText);
  }
}

/**
 * Reads XML documents as the browser parsed them.
 *
 * @remarks
 * Chromium (Edge, Chrome and others) has a built-in viewer that moves the parsed nodes into
 * a hidden element. Files the viewer skips (broken ones, or ones containing XHTML or SVG)
 * keep their nodes in the document itself, as Firefox keeps them in every file.
 */
class ParsedXmlReader implements PageReader {
  static readonly #VIEWER_SOURCE_ID = "webkit-xml-viewer-source-xml";

  /**
   * Accepts every page, so this reader goes last.
   *
   * @returns Always true.
   */
  canRead(): boolean {
    return true;
  }

  /**
   * Takes the nodes out of the viewer's hidden element, or out of the document.
   *
   * @param page - The page.
   * @returns The parsed nodes and the declaration.
   */
  read(page: Document): PageContent {
    const holder = page.getElementById(ParsedXmlReader.#VIEWER_SOURCE_ID) ?? page;
    const nodes = Array.from(holder.childNodes);
    page.replaceChildren();
    // With all children removed, the document serializes to its declaration alone.
    const declaration = new XMLSerializer().serializeToString(page);
    return { nodes, rawText: null, declaration };
  }
}

/** The readers, in the order they are tried. */
export const PAGE_READERS: readonly PageReader[] = [
  new PlainTextReader(),
  new FirefoxErrorReader(),
  new ParsedXmlReader(),
];

/** The part of a Firefox content script's global object that makes requests as the page. */
interface FirefoxContentScope {
  /** The page's own global object, whose requests count as the page's. Only in Firefox. */
  readonly content?: { readonly XMLHttpRequest: typeof XMLHttpRequest };
}

/**
 * Parses the text of an XML file as the browser would show it.
 *
 * @remarks
 * Chromium puts its error report into the nodes it read before the error. Firefox gives only
 * the report, so the part before the error is parsed on its own and follows the report.
 *
 * @param text - The text of the file.
 * @returns The parsed nodes with the browser's error report, the text and its declaration.
 */
export function parseXmlText(text: string): PageContent {
  const parsed = parseXml(text);
  const declaration = DECLARATION_PATTERN.exec(text)?.[1] ?? "";
  const report = parsed.documentElement;
  if (report.namespaceURI !== FIREFOX_ERROR_NAMESPACE) {
    return { nodes: Array.from(parsed.childNodes), rawText: text, declaration };
  }
  const { position } = parseFirefoxReport(report.firstChild?.textContent ?? "");
  const part = position ? parseXml(readablePart(text, position)) : null;
  const read = part && part.documentElement.namespaceURI !== FIREFOX_ERROR_NAMESPACE ? Array.from(part.childNodes) : [];
  return { nodes: [report, ...read], rawText: text, declaration };
}

/**
 * Parses an XML text.
 *
 * @param text - The text.
 * @returns The document, which in Firefox is a `parsererror` element alone if the text is not well-formed.
 */
function parseXml(text: string): Document {
  return new DOMParser().parseFromString(text, "application/xml");
}

/**
 * Reads a local file as the page that shows it would. Only local files are read: a response
 * would be asked of its server a second time, which could do something there again.
 *
 * @remarks
 * In Firefox a content script's own requests are made for the extension, which may not read
 * local files, so the request is made through `content`, for the page. It waits for the
 * answer, which is quick for a local file and keeps opening a file in one step.
 *
 * @param url - The address of the file.
 * @param charset - How the bytes become text.
 * @returns The text, or null if the address is no local file or could not be read.
 */
function requestAsPage(url: string, charset: string): string | null {
  if (!url.startsWith("file:")) return null;
  try {
    const Request = (globalThis as FirefoxContentScope).content?.XMLHttpRequest ?? XMLHttpRequest;
    const request = new Request();
    request.open("GET", url, false);
    request.overrideMimeType(`text/plain; charset=${charset}`);
    request.send();
    return request.responseText;
  } catch {
    return null;
  }
}

/**
 * Reads the text of a local file again, as {@link FirefoxErrorReader} does.
 *
 * @remarks
 * Firefox's extension pages can't read local files, so there the content script reads the file
 * for the workspace. Edge and Chrome refuse the request, so it is only made where the workspace
 * needs it. The bytes are decoded as the workspace decodes files, by their byte order mark or
 * declared encoding.
 *
 * @param url - The address of the file.
 * @returns The text, or null if the file could not be read.
 */
export function readFileAsPage(url: string): string | null {
  // Each byte becomes one character, U+0000 to U+007F or U+F780 to U+F7FF
  const bytes = requestAsPage(url, "x-user-defined");
  return bytes === null ? null : decodeFile(Uint8Array.from(bytes, (char) => char.charCodeAt(0) & 0xff));
}
