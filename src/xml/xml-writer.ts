import type { BreakIndent, TokenKind, TokenSink } from "../language/token-sink"
import { escapeAttribute, escapeText, escapeVerbatimText } from "./escape"
import type { BlockLayout, InlineLayout, Layout } from "./layout"
import { isNamespaceDeclaration, visitNode } from "./nodes"
import { dedentLines, displayLines } from "./whitespace"

/** How an opening tag is written. */
export interface OpeningTagOptions {
  /** Whether the tag ends with `/>`. */
  readonly selfClosing: boolean
  /** Whether each attribute goes on a line of its own. */
  readonly wrapAttributes: boolean
}

/**
 * Writes XML markup as a sequence of tokens into a {@link TokenSink}.
 *
 * @remarks
 * This class knows how tags, attributes, CDATA sections, comments and the like are spelled.
 * The sink decides what happens with each token: the view draws them highlighted, Copy joins
 * them into text. So both always agree on the markup.
 */
export class XmlWriter {
  readonly #sink: TokenSink

  /**
   * Creates a writer.
   *
   * @param sink - Where the tokens go.
   */
  constructor(sink: TokenSink) {
    this.#sink = sink
  }

  /**
   * Writes one piece of text.
   *
   * @param kind - What the text is.
   * @param text - The text, already escaped.
   * @param breaks - How the lines after a line break in it are indented.
   */
  #token(kind: TokenKind, text: string, breaks?: BreakIndent): void {
    this.#sink.token(kind, text, breaks)
  }

  /**
   * Writes the opening tag of an element, with all its attributes.
   *
   * @param element - The element.
   * @param options - Whether the tag closes itself and whether attributes are wrapped.
   */
  openingTag(element: Element, { selfClosing, wrapAttributes }: OpeningTagOptions): void {
    this.#token("punctuation", "<")
    this.#qualifiedName(element.nodeName, "tagName")
    for (const attribute of element.attributes) {
      if (wrapAttributes) this.#sink.lineBreak("deeper")
      else this.#token("plain", " ")
      this.#attribute(attribute)
    }
    this.#token("punctuation", selfClosing ? "/>" : ">")
  }

  /**
   * Writes the closing tag of an element.
   *
   * @param element - The element.
   */
  closingTag(element: Element): void {
    this.#sink.part("closingTag", () => {
      this.#token("punctuation", "</")
      this.#qualifiedName(element.nodeName, "tagName")
      this.#token("punctuation", ">")
    })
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
   * @param node - The node. Elements and nodes such as attributes are not written.
   */
  ownLine(node: Node): void {
    visitNode<undefined>(node, {
      text: (text) => {
        this.escaped(displayLines(text.data).map(escapeText).join("\n"), "text")
      },
      cdata: (cdata) => {
        this.cdata(cdata.data)
      },
      comment: (comment) => {
        this.comment(dedentLines(comment.data).join("\n"))
      },
      processingInstruction: (instruction) => {
        this.processingInstruction(instruction)
      },
      doctype: (doctype) => {
        this.doctype(doctype)
      },
      element: () => undefined,
      other: () => undefined,
    })
  }

  /**
   * Writes the text of an element that is drawn on one line with its tags.
   *
   * @param layout - The element's layout, which holds the text.
   */
  inlineText({ text, isCData, isVerbatim }: InlineLayout): void {
    if (isCData) this.cdata(text)
    else if (isVerbatim) this.escaped(escapeVerbatimText(text), "text", "exact")
    else this.escaped(escapeText(text), "text")
  }

  /**
   * Writes text that is already escaped. Entity references such as `&amp;` become tokens of their own.
   *
   * @param escaped - The escaped text.
   * @param kind - What the parts that are not entity references are.
   * @param breaks - How the lines after a line break in it are indented.
   */
  escaped(escaped: string, kind: TokenKind, breaks?: BreakIndent): void {
    for (const part of escaped.split(/(&#?\w+;)/)) {
      if (part) this.#token(part.startsWith("&") ? "entity" : kind, part, breaks)
    }
  }

  /**
   * Writes a CDATA section. Its line breaks are content and kept exactly.
   *
   * @param text - Its content.
   */
  cdata(text: string): void {
    this.#token("cdata", "<![CDATA[")
    this.#token("text", text, "exact")
    this.#token("cdata", "]]>")
  }

  /**
   * Writes a comment.
   *
   * @param text - Its content, between `<!--` and `-->`.
   * @param breaks - How the lines after a line break in it are indented.
   */
  comment(text: string, breaks?: BreakIndent): void {
    this.#token("comment", `<!--${text}-->`, breaks)
  }

  /**
   * Writes a processing instruction, for example `<?xml-stylesheet href="a.css"?>`.
   *
   * @param instruction - The processing instruction.
   */
  processingInstruction(instruction: ProcessingInstruction): void {
    const data = instruction.data ? ` ${instruction.data}` : ""
    this.#token("processingInstruction", `<?${instruction.target}${data}?>`, "exact")
  }

  /**
   * Writes the `<?xml ...?>` declaration.
   *
   * @param declaration - The declaration as it is in the file.
   */
  declaration(declaration: string): void {
    this.#token("processingInstruction", declaration)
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
    this.#token("processingInstruction", `<!DOCTYPE ${doctype.name}${publicId}${systemKeyword}${systemId}>`)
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
        this.escaped(escapeVerbatimText(text.data), "text", "exact")
      },
      comment: (comment) => {
        this.comment(comment.data, "exact")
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
    if (isNamespaceDeclaration(attribute)) this.#token("namespaceDeclaration", attribute.name)
    else this.#qualifiedName(attribute.name, "attribute")
    this.#token("punctuation", "=")
    this.#token("value", '"')
    this.escaped(escapeAttribute(attribute.value), "value")
    this.#token("value", '"')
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
      this.#token("prefix", name.slice(0, colon + 1))
      this.#token(kind, name.slice(colon + 1))
    } else {
      this.#token(kind, name)
    }
  }
}
