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

/** Where the lines of the view are in the formatted text, counted from 1. */
export interface LineNumbers {
  /** The first line of each node: an element's opening tag, or the start of a text or comment. */
  readonly start: ReadonlyMap<Node, number>
  /** The line of each closing tag that has a line of its own. */
  readonly closingTag: ReadonlyMap<Element, number>
  /** How many lines the formatted text has. */
  readonly count: number
}

/** A piece of the formatted text: one line, or several that cannot be split, such as a comment. */
interface Entry {
  /** The node the text belongs to. */
  readonly node: Node
  /** Whether the text is the closing tag of the element. */
  readonly isClosingTag: boolean
  /** The text, indented. It has line breaks only when it covers several lines. */
  readonly text: string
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
    return this.#entries(node, depth).map((entry) => entry.text)
  }

  /**
   * Finds the line in the output of {@link XmlFormatter.formatDocument} where each node starts.
   *
   * @remarks
   * The view numbers its lines with these, so they match the text the Copy button gives.
   *
   * @param document - The document.
   * @returns The line numbers.
   */
  lineNumbers({ nodes, declaration }: FormattableDocument): LineNumbers {
    const start = new Map<Node, number>()
    const closingTag = new Map<Element, number>()
    let line = declaration ? 1 + countLines(declaration) : 1
    for (const node of nodes) {
      for (const entry of this.#entries(node, 0)) {
        if (entry.isClosingTag) closingTag.set(entry.node as Element, line)
        else if (!start.has(entry.node)) start.set(entry.node, line)
        line += countLines(entry.text)
      }
    }
    return { start, closingTag, count: line - 1 }
  }

  /**
   * Formats one node and everything inside it into entries that know their node.
   *
   * @param node - The node to format.
   * @param depth - How many levels the node is indented by.
   * @returns The entries, in order.
   */
  #entries(node: Node, depth: number): Entry[] {
    const indent = this.#indent.repeat(depth)
    const entry = (text: string): Entry => ({ node, isClosingTag: false, text })
    const line = (write: (writer: TextMarkupWriter) => void): Entry[] => [entry(indent + TextMarkupWriter.write(write))]
    return visitNode<Entry[]>(node, {
      element: (element) => this.#elementEntries(element, depth),
      text: (text) => displayLines(text.data).map((textLine) => entry(indent + escapeText(textLine))),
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
   * @returns The entries.
   */
  #elementEntries(element: Element, depth: number): Entry[] {
    const indent = this.#indent.repeat(depth)
    const writer = new TextMarkupWriter(indent + this.#indent)
    const wrapAttributes = this.#layout.wrapsAttributes(element)
    const layout = this.#layout.layoutOf(element)
    const entry = (text: string, isClosingTag = false): Entry => ({ node: element, isClosingTag, text: indent + text })
    if (layout.kind !== "block") {
      writer.leaf(element, layout, wrapAttributes)
      return [entry(writer.text)]
    }
    writer.openingTag(element, { selfClosing: false, wrapAttributes })
    const closingTag = TextMarkupWriter.write((closing) => {
      closing.closingTag(element)
    })
    return [
      entry(writer.text),
      ...layout.children.flatMap((child) => this.#entries(child, depth + 1)),
      entry(closingTag, true),
    ]
  }
}

/**
 * Counts the lines of a text.
 *
 * @param text - The text.
 * @returns One more than the number of line breaks in it.
 */
function countLines(text: string): number {
  let count = 1
  for (let at = text.indexOf("\n"); at >= 0; at = text.indexOf("\n", at + 1)) count++
  return count
}
