import { m } from "../../paraglide/messages";
import type { FileStats, Language, OpenedFile, ParseError } from "../core/language";
import type { Settings } from "../../settings/settings";
import { nameOfAddress } from "../../shared/address";
import { LayoutPolicy } from "./layout";
import { isElement, isShown } from "./nodes";
import { PAGE_READERS, type PageContent, parseXmlText } from "./page-reader";
import { extractParseError } from "./parse-error";
import { XmlSyntax } from "./xml-syntax";

/** Everything an {@link XmlDocument} is made of. */
export interface XmlDocumentInit extends PageContent {
  /** Why reading stopped, or null if the file is well-formed. */
  readonly error: ParseError | null;
  /** The name of the file, shown in the toolbar and the tab. */
  readonly fileName: string;
}

/** The `<?xml ...?>` declaration, split into its parts. */
const DECLARATION = /^<\?xml\s+([\s\S]*?)\s*\?>$/;

/** XML, read from the page the browser parsed or parsed from a file's text. */
export const XML: Language = {
  name: "XML",
  extensions: ["xml"],
  open: (page, settings) => XmlDocument.fromPage(page, settings),
  read: (text, fileName, settings) => XmlDocument.fromText(text, fileName, settings),
};

/** The opened XML file, as the browser parsed it. */
export class XmlDocument implements OpenedFile<Node> {
  /**
   * The top-level nodes: the `<?xml ...?>` declaration as a processing instruction, other
   * processing instructions, comments, the doctype and the root element.
   */
  readonly nodes: readonly Node[];
  /** The same nodes as a set, where walks up the tree stop. */
  readonly topLevel: ReadonlySet<Node>;
  /** The exact text of the file. Only known for files the browser shows as plain text. */
  readonly rawText: string | null;
  /** Why reading stopped, or null if the file is well-formed. */
  readonly error: ParseError | null;
  /** The name of the file. */
  readonly fileName: string;
  /** Elements are entries, the layout policy decides which go on one line. */
  readonly syntax: XmlSyntax;
  readonly errorTitle = m.errorTitleXml();
  /** The browser stops reading at the first error. */
  readonly stopsAtError = true;

  #stats: FileStats | undefined;
  #sourceText: string | undefined;

  /**
   * Creates a document from its parts. Use {@link XmlDocument.fromPage} in the content script,
   * or {@link XmlDocument.fromText} for a file's text.
   *
   * @param init - The parsed nodes and what is known about the file.
   * @param settings - The limits for which elements go on one line.
   */
  constructor(init: XmlDocumentInit, settings: Settings) {
    const declaration = DECLARATION.exec(init.declaration)?.[1];
    const nodes = init.nodes.filter(isShown);
    if (declaration !== undefined) nodes.unshift(document.createProcessingInstruction("xml", declaration));
    this.nodes = nodes;
    this.topLevel = new Set(nodes);
    this.rawText = init.rawText;
    this.error = init.error;
    this.fileName = init.fileName;
    this.syntax = new XmlSyntax(new LayoutPolicy(settings), this.topLevel);
  }

  /**
   * Takes the XML the browser has parsed out of the page, and leaves the page empty.
   *
   * @param page - The page the content script runs in.
   * @param settings - The limits for which elements go on one line.
   * @returns The document.
   * @throws When no reader understands the page, which cannot happen with the readers there are.
   */
  static fromPage(page: Document, settings: Settings): XmlDocument {
    const reader = PAGE_READERS.find((candidate) => candidate.canRead(page));
    if (!reader) throw new Error("No reader understands this page");
    const fileName = nameOfAddress(page.location);
    return XmlDocument.#fromContent(reader.read(page), fileName, settings);
  }

  /**
   * Parses the text of a file. Its error is found as in the page, and the part before it is shown.
   *
   * @param text - The text of the file.
   * @param fileName - Its name.
   * @param settings - The limits for which elements go on one line.
   * @returns The document, which knows the exact text of the file.
   */
  static fromText(text: string, fileName: string, settings: Settings): XmlDocument {
    return XmlDocument.#fromContent(parseXmlText(text), fileName, settings);
  }

  /**
   * Creates a document from what was parsed, with the browser's error reports taken out.
   *
   * @param content - The parsed nodes and what is known about the file.
   * @param fileName - The name of the file.
   * @param settings - The limits for which elements go on one line.
   * @returns The document.
   */
  static #fromContent(content: PageContent, fileName: string, settings: Settings): XmlDocument {
    const { nodes, error } = extractParseError(content.nodes);
    return new XmlDocument({ ...content, nodes, error, fileName }, settings);
  }

  /**
   * How many elements the document has and how deeply they nest. Counted once, when first asked.
   *
   * @returns The counts.
   */
  get stats(): FileStats {
    this.#stats ??= countElements(this.nodes);
    return this.#stats;
  }

  /**
   * Whether the source text is rebuilt, because the browser does not give the text of the file.
   *
   * @returns Whether it is rebuilt.
   */
  get isSourceRebuilt(): boolean {
    return this.rawText === null;
  }

  /**
   * The text of the file when it is known, or else the XML rebuilt from what the browser
   * parsed. Built once, when first asked.
   *
   * @returns The source text.
   */
  get sourceText(): string {
    if (this.rawText !== null) return this.rawText;
    if (this.#sourceText === undefined) {
      const serializer = new XMLSerializer();
      this.#sourceText = this.nodes.map((node) => serializer.serializeToString(node)).join("\n");
    }
    return this.#sourceText;
  }
}

/**
 * Counts the elements under some nodes and how deeply they nest.
 *
 * @param nodes - The top-level nodes.
 * @returns The counts.
 */
function countElements(nodes: readonly Node[]): FileStats {
  let entries = 0;
  let depth = 0;
  const visit = (element: Element, level: number): void => {
    entries++;
    depth = Math.max(depth, level);
    for (const child of element.children) visit(child, level + 1);
  };
  for (const node of nodes) if (isElement(node)) visit(node, 1);
  return { entries, depth };
}
