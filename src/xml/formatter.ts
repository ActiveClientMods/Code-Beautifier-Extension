import { escapeText } from "./escape"
import type { LayoutPolicy } from "./layout"
import { TextMarkupWriter } from "./markup-writer"
import { visitNode } from "./nodes"
import { dedentLines, displayLines } from "./whitespace"

/** The parts of a document that {@link XmlFormatter.formatDocument} needs. */
export interface FormattableDocument {
  /** The top-level nodes. */
  readonly nodes: readonly Node[]
  /** The `<?xml ...?>` declaration, or an empty string if there is none. */
  readonly declaration: string
}

/** Writes XML as formatted text, laid out the way the view shows it. Used by the Copy buttons. */
export class XmlFormatter {
  readonly #layout: LayoutPolicy
  readonly #indent: string

  /**
   * Creates a formatter.
   *
   * @param layout - Decides which elements go on one line and which attributes are wrapped.
   * @param indent - The indentation per level, such as two spaces.
   */
  constructor(layout: LayoutPolicy, indent: string) {
    this.#layout = layout
    this.#indent = indent
  }

  /**
   * Formats a whole document.
   *
   * @param document - The document.
   * @returns The formatted text, ending with a line break.
   */
  formatDocument({ nodes, declaration }: FormattableDocument): string {
    const lines = nodes.flatMap((node) => this.formatNode(node))
    if (declaration) lines.unshift(declaration)
    return lines.join("\n") + "\n"
  }

  /**
   * Formats one node and everything inside it, starting at the left margin.
   *
   * @param node - The node.
   * @returns The formatted text, ending with a line break.
   */
  format(node: Node): string {
    return this.formatNode(node).join("\n") + "\n"
  }

  /**
   * Formats one node and everything inside it.
   *
   * @param node - The node to format.
   * @param depth - How many levels the node is indented by.
   * @returns The formatted lines, without line breaks.
   */
  formatNode(node: Node, depth = 0): string[] {
    const indent = this.#indent.repeat(depth)
    const line = (write: (writer: TextMarkupWriter) => void): string[] => [indent + TextMarkupWriter.write(write)]
    return visitNode<string[]>(node, {
      element: (element) => this.#formatElement(element, depth),
      text: (text) => displayLines(text.data).map((textLine) => indent + escapeText(textLine)),
      cdata: (cdata) =>
        line((writer) => {
          writer.cdata(cdata.data)
        }),
      comment: (comment) =>
        line((writer) => {
          writer.comment(dedentLines(comment.data).join("\n" + indent))
        }),
      processingInstruction: (instruction) =>
        line((writer) => {
          writer.processingInstruction(instruction)
        }),
      doctype: (doctype) =>
        line((writer) => {
          writer.doctype(doctype)
        }),
      other: () => [],
    })
  }

  /**
   * Formats an element and everything inside it.
   *
   * @param element - The element.
   * @param depth - How many levels it is indented by.
   * @returns The formatted lines.
   */
  #formatElement(element: Element, depth: number): string[] {
    const indent = this.#indent.repeat(depth)
    const writer = new TextMarkupWriter(indent + this.#indent)
    const wrapAttributes = this.#layout.wrapsAttributes(element)
    const layout = this.#layout.layoutOf(element)
    switch (layout.kind) {
      case "empty":
        writer.openingTag(element, { selfClosing: true, wrapAttributes })
        return [indent + writer.text]
      case "verbatim":
        writer.openingTag(element, { selfClosing: false, wrapAttributes })
        for (const child of element.childNodes) writer.verbatim(child)
        writer.closingTag(element)
        return [indent + writer.text]
      case "inline":
        writer.openingTag(element, { selfClosing: false, wrapAttributes })
        writer.inlineText(layout)
        writer.closingTag(element)
        return [indent + writer.text]
      case "block": {
        writer.openingTag(element, { selfClosing: false, wrapAttributes })
        const closingTag = TextMarkupWriter.write((closing) => {
          closing.closingTag(element)
        })
        return [
          indent + writer.text,
          ...layout.children.flatMap((child) => this.formatNode(child, depth + 1)),
          indent + closingTag,
        ]
      }
    }
  }
}
