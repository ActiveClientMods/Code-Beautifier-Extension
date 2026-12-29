import { m } from "../../paraglide/messages";
import type { FileStats, Language, OpenedFile, ParseError } from "../core/language";
import type { OutlineNode } from "../core/outline-node";
import { nameOfAddress } from "../../shared/address";
import { buildOutline } from "./json-outline";
import { JsonSyntax } from "./json-syntax";

/** JSON, read from the text the browser shows or from a file's text. */
export const JSON_LANGUAGE: Language = {
  name: "JSON",
  extensions: ["json"],
  open: (page) => JsonFile.fromPage(page),
  read: (text, fileName) => new JsonFile(text, fileName),
};

/**
 * An opened JSON file.
 *
 * @remarks
 * Edge and Chrome show JSON files as text in a `pre` element, next to an empty element for
 * their own viewer, so the exact text is known. Reading stops at the first error, and
 * everything before it is shown.
 */
export class JsonFile implements OpenedFile<OutlineNode> {
  readonly fileName: string;
  readonly nodes: readonly OutlineNode[];
  readonly syntax: JsonSyntax;
  readonly stats: FileStats;
  readonly sourceText: string;
  readonly isSourceRebuilt = false;
  readonly error: ParseError | null;
  readonly errorTitle = m.errorTitleJson();
  readonly stopsAtError = true;

  /**
   * Parses a file.
   *
   * @param text - The text of the file.
   * @param fileName - Its name.
   */
  constructor(text: string, fileName: string) {
    this.fileName = fileName;
    this.sourceText = text;
    const outline = buildOutline(text.replace(/\r\n?/g, "\n"));
    this.nodes = outline.nodes;
    this.stats = { entries: outline.entries, depth: outline.depth };
    this.error = outline.error;
    this.syntax = new JsonSyntax(this.nodes, text);
  }

  /**
   * Takes the text of the file out of the page, and leaves the page empty.
   *
   * @param page - The page the content script runs in.
   * @returns The file.
   */
  static fromPage(page: Document): JsonFile {
    const text = (page.querySelector("body > pre") ?? page.body).textContent;
    page.replaceChildren();
    const fileName = nameOfAddress(page.location);
    return new JsonFile(text, fileName);
  }
}
