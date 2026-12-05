import { MarkupWriter, type TokenKind } from "../../xml/markup-writer"
import { CLASS } from "../classes"
import { appendSpan, createElement } from "../dom"
import { appendMoreBadge, type LongValueSettings, shortenValue } from "./long-values"

/** The classes each kind of token is drawn with. */
const TOKEN_CLASSES: Readonly<Record<TokenKind, string | readonly string[] | undefined>> = {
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
}

/**
 * Writes markup as highlighted `span` elements into a line of the view.
 *
 * @remarks
 * Where the text the Copy button gives breaks the line, at a wrapped attribute or a line break
 * in a text or comment, the rest goes into a sub-line: a `span` shown as a block of its own,
 * which gets its own line number.
 */
export class DomMarkupWriter extends MarkupWriter {
  readonly #line: Element
  readonly #longValues: LongValueSettings | undefined
  /** Where tokens go: the line, its last sub-line, or a closing tag. */
  #target: Element

  /**
   * Creates a writer that appends to a line.
   *
   * @param line - The element to append to.
   * @param longValues - Which values and texts are shortened. Without it, nothing is.
   */
  constructor(line: Element, longValues?: LongValueSettings) {
    super()
    this.#line = line
    this.#target = line
    this.#longValues = longValues
  }

  /**
   * Writes the closing tag into a `span` of its own, so it can be styled as a whole.
   *
   * @param element - The element.
   */
  override closingTag(element: Element): void {
    const outer = this.#target
    this.#target = outer.appendChild(createElement("span", CLASS.closingTag))
    super.closingTag(element)
    this.#target = outer
  }

  /**
   * Appends a token as a `span` with the classes of its kind. Long values and texts are shortened.
   *
   * @param kind - What the text is.
   * @param text - The text.
   */
  protected override token(kind: TokenKind, text: string): void {
    const longValues = kind === "value" || kind === "text" ? this.#longValues : undefined
    const shortened = longValues ? shortenValue(text, longValues) : null
    const className = TOKEN_CLASSES[kind]
    const parts = (shortened?.shown ?? text).split("\n")
    parts.forEach((part, index) => {
      if (index > 0) this.#startSubLine(CLASS.subLine)
      if (part) appendSpan(this.#target, part, className)
    })
    if (shortened) appendMoreBadge(this.#target, shortened.hidden, className)
  }

  /** Starts a new attribute line inside the line. */
  protected override attributeBreak(): void {
    this.#startSubLine([CLASS.subLine, CLASS.attributeLine])
  }

  /**
   * Starts a sub-line, where the next tokens go.
   *
   * @param className - Its classes.
   */
  #startSubLine(className: string | readonly string[]): void {
    this.#target = this.#line.appendChild(createElement("span", className))
  }
}
