import type { Settings } from "../../settings/settings";
import type { Syntax } from "./syntax";

/** A place in a file. Lines and columns are counted from 1. */
export interface TextPosition {
  /** The line, from 1. */
  readonly line: number;
  /** The column in the line, from 1. */
  readonly column: number;
}

/** Where and why a file could not be read completely. */
export interface ParseError {
  /** What went wrong, as the parser says it. */
  readonly message: string;
  /** Missing when the parser's message has no position. */
  readonly position?: TextPosition;
}

/** How many entries a file has and how deeply they nest. */
export interface FileStats {
  /** How many entries the file has: elements in XML, keys and items in YAML and JSON. */
  readonly entries: number;
  /** The deepest level of nesting, where the top level is level 1. */
  readonly depth: number;
}

/**
 * A file that a {@link Language} has read from the page or from its text.
 *
 * @typeParam N - The type of the nodes of the language.
 */
export interface OpenedFile<N extends object> {
  /** The name of the file, shown in the toolbar and the tab. */
  readonly fileName: string;
  /** The top-level nodes. */
  readonly nodes: readonly N[];
  /** How the nodes are laid out, written and found by path. */
  readonly syntax: Syntax<N>;
  /** How many entries there are and how deeply they nest. */
  readonly stats: FileStats;
  /** The text shown in Source view. */
  readonly sourceText: string;
  /** Whether {@link OpenedFile.sourceText} was rebuilt from the parsed nodes, because the exact text is not known. */
  readonly isSourceRebuilt: boolean;
  /** Why reading stopped or failed, or null if the file is fine. */
  readonly error: ParseError | null;
  /** The title of the banner shown when there is an error, such as "This file is not well-formed XML". */
  readonly errorTitle: string;
  /**
   * Whether reading stopped at the error, so only the part before it is shown. The view then
   * marks where it stopped. Otherwise the error is only reported.
   */
  readonly stopsAtError: boolean;
}

/**
 * A language the extension shows, such as XML.
 *
 * @remarks
 * To add a language, implement this and its {@link Syntax}, add it to `LANGUAGES` in
 * `src/formats/languages.ts`, add its file extensions to the `matches` in `manifest.json`, and add its content
 * types to `src/formats/response.ts`.
 */
export interface Language {
  /** Its name, such as `XML`. */
  readonly name: string;
  /** The file extensions it opens, in lower case and without the dot. */
  readonly extensions: readonly string[];

  /**
   * Reads the file out of the page and leaves the page empty.
   *
   * @param page - The page the content script runs in.
   * @param settings - Limits for layout.
   * @returns The file.
   */
  open(page: Document, settings: Settings): OpenedFile<object>;

  /**
   * Reads a file from its text, such as one loaded from disk.
   *
   * @param text - The text of the file.
   * @param fileName - Its name.
   * @param settings - Limits for layout.
   * @returns The file.
   */
  read(text: string, fileName: string, settings: Settings): OpenedFile<object>;
}

/**
 * Returns the line and column of a place in a text.
 *
 * @param text - The text.
 * @param offset - The place, counted in characters from 0.
 * @returns The line and column, counted from 1.
 */
export function positionAt(text: string, offset: number): TextPosition {
  const before = text.slice(0, offset);
  const lineStart = before.lastIndexOf("\n") + 1;
  return { line: before.split("\n").length, column: offset - lineStart + 1 };
}
