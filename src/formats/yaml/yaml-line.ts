/**
 * One line of the outline of a YAML file while it is built: its words, line breaks and comments.
 *
 * @packageDocumentation
 */

import type { LinePiece } from "../core/outline-node";
import type { BreakIndent, TokenKind } from "../core/token-sink";

/** Comments found while a line is built, by where they go. */
export interface Comments {
  /** On lines of their own before the entry. */
  readonly before: string[];
  /** On lines of their own after the entry's line: first among its children, or after it. */
  readonly inside: string[];
}

/**
 * Collects the pieces of one line, with a space between words and comments at the end.
 *
 * @remarks
 * Comments must end a line, so a comment found in the middle of it waits until the line is done.
 */
export class LineBuilder {
  readonly #pieces: LinePiece[] = [];
  readonly #dashGap: string;
  readonly #trailing: string[] = [];
  /** What goes before the next word. */
  #space = "";
  /** Whether a line break has come since the line's first word. */
  #broken = false;

  /**
   * Creates an empty line.
   *
   * @param dashGap - What follows a list item's `-`.
   */
  constructor(dashGap: string) {
    this.#dashGap = dashGap;
  }

  /**
   * Whether nothing is written yet.
   *
   * @returns Whether the line is empty.
   */
  get isEmpty(): boolean {
    return this.#pieces.length === 0;
  }

  /**
   * Writes a word, after a space if something comes before it.
   *
   * @param kind - What it is.
   * @param text - The text.
   * @param breaks - How the lines after a line break in it are indented.
   */
  word(kind: TokenKind, text: string, breaks?: BreakIndent): void {
    if (this.#space) this.#pieces.push({ kind: "plain", text: this.#space });
    this.#pieces.push(breaks ? { kind, text, breaks } : { kind, text });
    this.#space = " ";
  }

  /**
   * Writes a word right after the one before, such as `:` after a key.
   *
   * @param kind - What it is.
   * @param text - The text.
   */
  glue(kind: TokenKind, text: string): void {
    this.#pieces.push({ kind, text });
    this.#space = " ";
  }

  /**
   * Writes a word that the next one follows without a space, such as `[`.
   *
   * @param kind - What it is.
   * @param text - The text.
   */
  open(kind: TokenKind, text: string): void {
    this.word(kind, text);
    this.#space = "";
  }

  /** Writes the `-` of a list item. */
  dash(): void {
    this.word("punctuation", "-");
    this.#space = this.#dashGap;
  }

  /**
   * Places a comment: at the end of this line if it is on it, or on a line of its own.
   *
   * @param text - The comment, with its `#`.
   * @param comments - Where comments on lines of their own go.
   */
  comment(text: string, comments: Comments): void {
    if (this.isEmpty) comments.before.push(text);
    else if (this.#broken) comments.inside.push(text);
    else this.#trailing.push(text);
  }

  /** Notes a line break in the file. Comments after it are not on this line. */
  newline(): void {
    if (!this.isEmpty) this.#broken = true;
  }

  /**
   * Starts a new line inside this one, after the comments that wait for the end of the line.
   *
   * @param indent - How it is indented.
   */
  lineBreak(indent: "same" | "deeper"): void {
    this.#flushComments();
    this.#pieces.push({ lineBreak: indent });
    this.#space = "";
    this.#broken = false;
  }

  /**
   * Writes the content of a block scalar on the lines after this one.
   *
   * @param text - The content, without indentation.
   */
  body(text: string): void {
    this.#flushComments();
    if (text) this.#pieces.push({ kind: "value", text: `\n${text}`, breaks: "deeper" });
  }

  /**
   * Ends the line.
   *
   * @returns Its pieces.
   */
  finish(): LinePiece[] {
    this.#flushComments();
    return this.#pieces;
  }

  /** Writes the comments that wait for the end of the line. */
  #flushComments(): void {
    for (const text of this.#trailing.splice(0)) this.word("comment", text);
  }
}
