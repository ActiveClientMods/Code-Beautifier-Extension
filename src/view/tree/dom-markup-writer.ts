import { MarkupWriter, type OpeningTagOptions, type TokenKind } from "../../xml/markup-writer"
import { CLASS } from "../classes"
import { appendSpan, createElement } from "../dom"
import { appendValue, type LongValueSettings } from "./long-values"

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

/** Writes markup as highlighted `span` elements into a line of the view. */
export class DomMarkupWriter extends MarkupWriter {
  readonly #line: Element
  readonly #longValues: LongValueSettings | undefined
  /** Where tokens go: the line, an attribute line of a wrapped opening tag, or a closing tag. */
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
   * Writes the opening tag. Wrapped attributes go into lines of their own inside it.
   *
   * @param element - The element.
   * @param options - Whether the tag closes itself and whether attributes are wrapped.
   */
  override openingTag(element: Element, options: OpeningTagOptions): void {
    super.openingTag(element, options)
    this.#target = this.#line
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
    if (this.#longValues && (kind === "value" || kind === "text")) {
      appendValue(this.#target, text, TOKEN_CLASSES[kind], this.#longValues)
    } else {
      appendSpan(this.#target, text, TOKEN_CLASSES[kind])
    }
  }

  /** Starts a new attribute line inside the line. */
  protected override attributeBreak(): void {
    this.#target = this.#line.appendChild(createElement("span", CLASS.attributeLine))
  }
}
