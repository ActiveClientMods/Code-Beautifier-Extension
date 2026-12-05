/** What a reader takes out of the page. */
export interface PageContent {
  /** The top-level nodes: processing instructions, comments, the doctype and the root element. */
  readonly nodes: Node[]
  /** The exact text of the file. Only known for files the browser shows as plain text. */
  readonly rawText: string | null
  /** The `<?xml ...?>` declaration, or an empty string if the file has none. */
  readonly declaration: string
}

/**
 * Takes the XML the browser has parsed out of the page and empties the page.
 *
 * @remarks
 * There is one reader for each way a browser presents a file. A reader for Firefox's XML
 * viewer would be added here.
 */
export interface PageReader {
  /**
   * Returns whether this reader understands the page.
   *
   * @param page - The page the content script runs in.
   * @returns Whether {@link PageReader.read} can be used on it.
   */
  canRead(page: Document): boolean

  /**
   * Takes the content out of the page and leaves the page empty.
   *
   * @param page - The page the content script runs in.
   * @returns What the browser parsed.
   */
  read(page: Document): PageContent
}

/** The `<?xml ...?>` declaration at the start of a file. `\s` also skips a byte order mark. */
const DECLARATION_PATTERN = /^\s*(<\?xml\s[^?]*\?>)/

/**
 * Reads files the browser shows as plain text by parsing their text.
 *
 * @remarks
 * Only happens for file types the browser does not treat as XML, when they are added to
 * the `matches` in manifest.json.
 */
export class PlainTextReader implements PageReader {
  /**
   * Returns whether the browser shows the page as plain text.
   *
   * @param page - The page.
   * @returns Whether the page is plain text.
   */
  canRead(page: Document): boolean {
    return page.contentType === "text/plain"
  }

  /**
   * Parses the text of the page.
   *
   * @param page - The page.
   * @returns The parsed nodes and the exact text.
   */
  read(page: Document): PageContent {
    const rawText = page.body.textContent
    const parsed = new DOMParser().parseFromString(rawText, "application/xml")
    const declaration = DECLARATION_PATTERN.exec(rawText)?.[1] ?? ""
    page.replaceChildren()
    return { nodes: Array.from(parsed.childNodes), rawText, declaration }
  }
}

/**
 * Reads XML documents the way Chromium (Edge, Chrome and others) presents them.
 *
 * @remarks
 * Chromium's built-in viewer moves the parsed nodes into a hidden element. Files the
 * viewer skips (broken ones, or ones containing XHTML or SVG) keep their nodes in the
 * document itself.
 */
export class ChromiumXmlReader implements PageReader {
  static readonly #VIEWER_SOURCE_ID = "webkit-xml-viewer-source-xml"

  /**
   * Accepts every page, so this reader goes last.
   *
   * @returns Always true.
   */
  canRead(): boolean {
    return true
  }

  /**
   * Takes the nodes out of the viewer's hidden element, or out of the document.
   *
   * @param page - The page.
   * @returns The parsed nodes and the declaration.
   */
  read(page: Document): PageContent {
    const holder = page.getElementById(ChromiumXmlReader.#VIEWER_SOURCE_ID) ?? page
    const nodes = Array.from(holder.childNodes)
    page.replaceChildren()
    // With all children removed, the document serializes to its declaration alone.
    const declaration = new XMLSerializer().serializeToString(page)
    return { nodes, rawText: null, declaration }
  }
}

/** The readers, in the order they are tried. */
export const PAGE_READERS: readonly PageReader[] = [new PlainTextReader(), new ChromiumXmlReader()]
