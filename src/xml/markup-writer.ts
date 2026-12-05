import { escapeAttribute, escapeText, escapeVerbatimText } from "./escape"
import type { BlockLayout, InlineLayout, Layout } from "./layout"
import { isNamespaceDeclaration, visitNode } from "./nodes"
import { dedentLines, displayLines } from "./whitespace"

/** The kinds of text a writer receives. The view gives each kind its own colour, Copy ignores them. */
export type TokenKind =
  | "plain"
  | "punctuation"
  | "tagName"
  | "prefix"
  | "attribute"
  | "namespaceDeclaration"
  | "value"
  | "text"
  | "entity"
  | "cdata"
  | "comment"
  | "processingInstruction"

/** How an opening tag is written. */
export interface OpeningTagOptions {
  /** Whether the tag ends with `/>`. */
  readonly selfClosing: boolean
  /** Whether each attribute goes on a line of its own. */
  readonly wrapAttributes: boolean
}

/**
 * Writes XML markup as a sequence of tokens.
 *
 * @remarks
 * This class knows how tags, attributes, CDATA sections, comments and the like are spelled.
 * Subclasses only decide what happens with each token: {@link TextMarkupWriter} joins them
 * into text for the Copy buttons, and the view's writer turns them into highlighted
 * elements. So both always agree on the markup.
 */
export abstract class MarkupWriter {
  /**
   * Writes one piece of text.
   *
   * @param kind - What the text is.
   * @param text - The text, already escaped.
   */
  protected abstract token(kind: TokenKind, text: string): void

  /** Starts a new line for the next attribute of an opening tag whose attributes are wrapped. */
  protected abstract attributeBreak(): void

  /**
   * Writes the opening tag of an element, with all its attributes.
   *
   * @param element - The element.
   * @param options - Whether the tag closes itself and whether attributes are wrapped.
   */
  openingTag(element: Element, { selfClosing, wrapAttributes }: OpeningTagOptions): void {
    this.token("punctuation", "<")
    this.#qualifiedName(element.nodeName, "tagName")
    for (const attribute of element.attributes) {
      if (wrapAttributes) this.attributeBreak()
      else this.token("plain", " ")
      this.#attribute(attribute)
    }
    this.token("punctuation", selfClosing ? "/>" : ">")
  }

  /**
   * Writes the closing tag of an element.
   *
   * @param element - The element.
   */
  closingTag(element: Element): void {
    this.token("punctuation", "</")
    this.#qualifiedName(element.nodeName, "tagName")
    this.token("punctuation", ">")
  }

  /**
   * Writes an element that fits on one line: with its text, inside `xml:space="preserve"`, or empty.
   *
   * @param element - The element.
   * @param layout - Its layout.
   * @param wrapAttributes - Whether each attribute goes on a line of its own.
   */
  leaf(element: Element, layout: Exclude<Layout, BlockLayout>, wrapAttributes: boolean): void {
    switch (layout.kind) {
      case "verbatim":
        this.openingTag(element, { selfClosing: false, wrapAttributes })
        for (const child of element.childNodes) this.verbatim(child)
        this.closingTag(element)
        return
      case "empty":
        this.openingTag(element, { selfClosing: true, wrapAttributes })
        return
      case "inline":
        this.openingTag(element, { selfClosing: false, wrapAttributes })
        this.inlineText(layout)
        this.closingTag(element)
    }
  }

  /**
   * Writes a node that is not an element the way the view shows it on a line of its own.
   *
   * @param node - The node.
   * @returns Whether the node is shown. Elements and nodes such as attributes are not written.
   */
  ownLine(node: Node): boolean {
    return visitNode<boolean>(node, {
      text: (text) => {
        this.escaped(displayLines(text.data).map(escapeText).join("\n"), "text")
        return true
      },
      cdata: (cdata) => {
        this.cdata(cdata.data)
        return true
      },
      comment: (comment) => {
        this.comment(dedentLines(comment.data).join("\n"))
        return true
      },
      processingInstruction: (instruction) => {
        this.processingInstruction(instruction)
        return true
      },
      doctype: (doctype) => {
        this.doctype(doctype)
        return true
      },
      element: () => false,
      other: () => false,
    })
  }

  /**
   * Writes the text of an element that is drawn on one line with its tags.
   *
   * @param layout - The element's layout, which holds the text.
   */
  inlineText({ text, isCData, isVerbatim }: InlineLayout): void {
    if (isCData) this.cdata(text)
    else this.escaped(isVerbatim ? escapeVerbatimText(text) : escapeText(text), "text")
  }

  /**
   * Writes text that is already escaped. Entity references such as `&amp;` become tokens of their own.
   *
   * @param escaped - The escaped text.
   * @param kind - What the parts that are not entity references are.
   */
  escaped(escaped: string, kind: TokenKind): void {
    for (const part of escaped.split(/(&#?\w+;)/)) {
      if (part) this.token(part.startsWith("&") ? "entity" : kind, part)
    }
  }

  /**
   * Writes a CDATA section.
   *
   * @param text - Its content.
   */
  cdata(text: string): void {
    this.token("cdata", "<![CDATA[")
    this.token("text", text)
    this.token("cdata", "]]>")
  }

  /**
   * Writes a comment.
   *
   * @param text - Its content, between `<!--` and `-->`.
   */
  comment(text: string): void {
    this.token("comment", `<!--${text}-->`)
  }

  /**
   * Writes a processing instruction, for example `<?xml-stylesheet href="a.css"?>`.
   *
   * @param instruction - The processing instruction.
   */
  processingInstruction(instruction: ProcessingInstruction): void {
    const data = instruction.data ? ` ${instruction.data}` : ""
    this.token("processingInstruction", `<?${instruction.target}${data}?>`)
  }

  /**
   * Writes the `<?xml ...?>` declaration.
   *
   * @param declaration - The declaration as it is in the file.
   */
  declaration(declaration: string): void {
    this.token("processingInstruction", declaration)
  }

  /**
   * Writes a document type declaration.
   *
   * @remarks
   * The parser does not keep the internal subset (the part in square brackets), so it is not written.
   *
   * @param doctype - The document type declaration.
   */
  doctype(doctype: DocumentType): void {
    const publicId = doctype.publicId ? ` PUBLIC "${doctype.publicId}"` : ""
    const systemKeyword = !doctype.publicId && doctype.systemId ? " SYSTEM" : ""
    const systemId = doctype.systemId ? ` "${doctype.systemId}"` : ""
    this.token("processingInstruction", `<!DOCTYPE ${doctype.name}${publicId}${systemKeyword}${systemId}>`)
  }

  /**
   * Writes a node inside `xml:space="preserve"` and everything in it, with every character
   * kept and no indentation added.
   *
   * @param node - The node.
   */
  verbatim(node: Node): void {
    visitNode<undefined>(node, {
      element: (element) => {
        const hasContent = element.firstChild !== null
        this.openingTag(element, { selfClosing: !hasContent, wrapAttributes: false })
        if (!hasContent) return
        for (const child of element.childNodes) this.verbatim(child)
        this.closingTag(element)
      },
      cdata: (cdata) => {
        this.cdata(cdata.data)
      },
      text: (text) => {
        this.escaped(escapeVerbatimText(text.data), "text")
      },
      comment: (comment) => {
        this.comment(comment.data)
      },
      processingInstruction: (instruction) => {
        this.processingInstruction(instruction)
      },
      doctype: () => undefined,
      other: () => undefined,
    })
  }

  /**
   * Writes an attribute as `name="value"`.
   *
   * @param attribute - The attribute.
   */
  #attribute(attribute: Attr): void {
    if (isNamespaceDeclaration(attribute)) this.token("namespaceDeclaration", attribute.name)
    else this.#qualifiedName(attribute.name, "attribute")
    this.token("punctuation", "=")
    this.token("value", '"')
    this.escaped(escapeAttribute(attribute.value), "value")
    this.token("value", '"')
  }

  /**
   * Writes a name like `soap:Body`, with the prefix as a token of its own.
   *
   * @param name - The qualified name.
   * @param kind - What the part after the prefix is.
   */
  #qualifiedName(name: string, kind: TokenKind): void {
    const colon = name.indexOf(":")
    if (colon > 0) {
      this.token("prefix", name.slice(0, colon + 1))
      this.token(kind, name.slice(colon + 1))
    } else {
      this.token(kind, name)
    }
  }
}

/** Writes markup as plain text, for the Copy buttons. */
export class TextMarkupWriter extends MarkupWriter {
  readonly #parts: string[] = []
  readonly #attributeIndent: string

  /**
   * Creates an empty writer.
   *
   * @param attributeIndent - What wrapped attributes are indented by.
   */
  constructor(attributeIndent = "") {
    super()
    this.#attributeIndent = attributeIndent
  }

  /**
   * Writes markup with a new writer and returns the text.
   *
   * @param write - Writes the markup.
   * @param attributeIndent - What wrapped attributes are indented by.
   * @returns The text written.
   */
  static write(write: (writer: TextMarkupWriter) => void, attributeIndent = ""): string {
    const writer = new TextMarkupWriter(attributeIndent)
    write(writer)
    return writer.text
  }

  /**
   * Everything written so far.
   *
   * @returns The text.
   */
  get text(): string {
    return this.#parts.join("")
  }

  /**
   * Adds the text of a token.
   *
   * @param _kind - Not used: plain text has no colours.
   * @param text - The text.
   */
  protected override token(_kind: TokenKind, text: string): void {
    this.#parts.push(text)
  }

  /** Starts a new, indented line. */
  protected override attributeBreak(): void {
    this.#parts.push("\n", this.#attributeIndent)
  }
}
