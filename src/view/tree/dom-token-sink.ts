import type { BreakIndent, LinePart, TokenKind, TokenSink } from "../../formats/core/token-sink";
import { CLASS } from "../classes";
import { appendSpan, createElement } from "../dom";
import { appendMoreBadge, type LongValueSettings, shortenValue } from "./long-values";

/** The classes each kind of token is drawn with. */
export const TOKEN_CLASSES: Readonly<Record<TokenKind, string | readonly string[] | undefined>> = {
  plain: undefined,
  punctuation: CLASS.punctuation,
  tagName: CLASS.tagName,
  prefix: CLASS.prefix,
  attribute: CLASS.attribute,
  namespaceDeclaration: [CLASS.attribute, CLASS.namespaceDeclaration],
  value: CLASS.value,
  text: CLASS.text,
  entity: CLASS.entity,
  cdata: CLASS.cdata,
  comment: CLASS.comment,
  processingInstruction: CLASS.processingInstruction,
  key: CLASS.key,
  number: CLASS.number,
  keyword: CLASS.keyword,
  anchor: CLASS.anchor,
  typeTag: CLASS.typeTag,
};

/** The classes of the parts of a line that are styled as a whole. */
const PART_CLASSES: Readonly<Record<LinePart, string>> = {
  closingTag: CLASS.closingTag,
};

/** How a {@link DomTokenSink} draws. */
export interface DomTokenSinkOptions {
  /** Which values and texts are shortened. Without it, nothing is. */
  readonly longValues?: LongValueSettings;
  /** Whether shortened values show none of their start, only the badge. */
  readonly hideLongValues?: boolean;
  /** Called each time a value is shortened. */
  readonly onShorten?: () => void;
  /** Whether {@link DomTokenSink.lineBreak} writes a space instead, so the line stays one line. */
  readonly oneLine?: boolean;
}

/**
 * Draws tokens as highlighted `span` elements into a line of the view.
 *
 * @remarks
 * Where the text the Copy button gives breaks the line, such as at a wrapped attribute or a
 * line break in a text or comment, the rest goes into a sub-line: a `span` shown as a block of
 * its own, which gets its own line number.
 */
export class DomTokenSink implements TokenSink {
  readonly #line: Element;
  readonly #longValues: LongValueSettings | undefined;
  readonly #hideLongValues: boolean;
  readonly #onShorten: (() => void) | undefined;
  readonly #oneLine: boolean;
  /** Where tokens go: the line, its last sub-line, or a part. */
  #target: Element;

  /**
   * Creates a sink that appends to a line.
   *
   * @param line - The element to append to.
   * @param options - Which values are shortened and how, and whether breaks become spaces.
   */
  constructor(
    line: Element,
    { longValues, hideLongValues = false, onShorten, oneLine = false }: DomTokenSinkOptions = {},
  ) {
    this.#line = line;
    this.#target = line;
    this.#longValues = longValues;
    this.#hideLongValues = hideLongValues;
    this.#onShorten = onShorten;
    this.#oneLine = oneLine;
  }

  /**
   * Appends a token as a `span` with the classes of its kind. Long values and texts are shortened.
   *
   * @param kind - What the text is.
   * @param text - The text.
   * @param breaks - How the lines after a line break in it are indented.
   */
  token(kind: TokenKind, text: string, breaks: BreakIndent = "same"): void {
    const longValues = kind === "value" || kind === "text" ? this.#longValues : undefined;
    const shortened = longValues ? shortenValue(text, longValues, this.#hideLongValues) : null;
    const className = TOKEN_CLASSES[kind];
    const parts = (shortened?.shown ?? text).split("\n");
    parts.forEach((part, index) => {
      if (index > 0) this.#startSubLine(breaks === "deeper" ? "deeper" : "same");
      if (part) appendSpan(this.#target, part, className);
    });
    if (!shortened) return;
    appendMoreBadge(this.#target, shortened, className);
    this.#onShorten?.();
  }

  /**
   * Starts a sub-line, or writes a space in a one-line sink.
   *
   * @param indent - How the sub-line is indented.
   */
  lineBreak(indent: "same" | "deeper"): void {
    if (this.#oneLine) appendSpan(this.#target, " ");
    else this.#startSubLine(indent);
  }

  /**
   * Writes the tokens of a part into a `span` of its own, so it can be styled as a whole.
   *
   * @param part - What the tokens are.
   * @param write - Writes them.
   */
  part(part: LinePart, write: () => void): void {
    const outer = this.#target;
    this.#target = outer.appendChild(createElement("span", PART_CLASSES[part]));
    write();
    this.#target = outer;
  }

  /**
   * Starts a sub-line, where the next tokens go.
   *
   * @param indent - Whether it is indented like the line or one level deeper.
   */
  #startSubLine(indent: "same" | "deeper"): void {
    const className = indent === "deeper" ? [CLASS.subLine, CLASS.deeperLine] : CLASS.subLine;
    this.#target = this.#line.appendChild(createElement("span", className));
  }
}
