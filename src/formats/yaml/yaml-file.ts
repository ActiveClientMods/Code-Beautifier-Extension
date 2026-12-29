import { m } from "../../paraglide/messages";
import { Composer, Parser } from "yaml";
import { type FileStats, type Language, type OpenedFile, type ParseError, positionAt } from "../core/language";
import type { Settings } from "../../settings/settings";
import { nameOfAddress } from "../../shared/address";
import type { OutlineNode } from "../core/outline-node";
import { buildOutline } from "./yaml-outline";
import { YamlSyntax } from "./yaml-syntax";

/** YAML, read from the text the browser shows or from a file's text. */
export const YAML: Language = {
  name: "YAML",
  extensions: ["yaml", "yml"],
  open: (page, settings) => YamlFile.fromPage(page, settings),
  read: (text, fileName, settings) => new YamlFile(text, fileName, settings),
};

/**
 * An opened YAML file.
 *
 * @remarks
 * Browsers show YAML files as plain text, so the exact text is known. It is parsed with the
 * `yaml` library: its concrete syntax tree gives the outline, with comments and the spelling of
 * every value, and composing documents from it finds the errors. A file with an error is shown
 * as far as the parser understood it.
 */
export class YamlFile implements OpenedFile<OutlineNode> {
  readonly fileName: string;
  readonly nodes: readonly OutlineNode[];
  readonly syntax: YamlSyntax;
  readonly stats: FileStats;
  readonly sourceText: string;
  readonly isSourceRebuilt = false;
  readonly error: ParseError | null;
  readonly errorTitle = m.errorTitleYaml();
  readonly stopsAtError = false;

  /**
   * Parses a file.
   *
   * @param text - The text of the file.
   * @param fileName - Its name.
   * @param settings - The indentation Copy uses, which lines up list items that start with a key.
   */
  constructor(text: string, fileName: string, settings: Pick<Settings, "copyIndent">) {
    this.fileName = fileName;
    this.sourceText = text;
    const normalized = text.replace(/\r\n?/g, "\n");
    const tokens = Array.from(new Parser().parse(normalized));
    // Integers stay exact when they are copied as JSON, also those too large for a number
    const documents = Array.from(new Composer({ intAsBigInt: true }).compose(tokens));
    const first = documents.flatMap((document) => document.errors)[0];
    this.error = first
      ? { message: first.message.split("\n")[0] ?? "", position: positionAt(normalized, first.pos[0]) }
      : null;
    const outline = buildOutline(tokens, settings.copyIndent);
    this.nodes = outline.nodes;
    this.stats = { entries: outline.entries, depth: outline.depth };
    this.syntax = new YamlSyntax(this.nodes, documents);
  }

  /**
   * Takes the text of the file out of the page, and leaves the page empty.
   *
   * @param page - The page the content script runs in, which shows the file as plain text.
   * @param settings - The indentation Copy uses.
   * @returns The file.
   */
  static fromPage(page: Document, settings: Pick<Settings, "copyIndent">): YamlFile {
    const text = page.body.textContent;
    page.replaceChildren();
    const fileName = nameOfAddress(page.location);
    return new YamlFile(text, fileName, settings);
  }
}
