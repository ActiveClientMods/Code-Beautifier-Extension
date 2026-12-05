import { isElement, isShown } from "../xml/nodes"
import { PAGE_READERS, type PageContent } from "./page-reader"
import { extractParseError, type ParseError } from "./parse-error"

/** How many elements a file has and how deeply they nest. */
export interface DocumentStats {
  readonly elementCount: number
  /** The deepest level of nesting, where the root element is level 1. */
  readonly depth: number
}

/** Everything an {@link XmlDocument} is made of. */
export interface XmlDocumentInit extends PageContent {
  /** Why reading stopped, or null if the file is well-formed. */
  readonly error: ParseError | null
  /** The name of the file, shown in the toolbar and the tab. */
  readonly fileName: string
}

/** The `<?xml ...?>` declaration, split into its parts. */
const DECLARATION = /^<\?xml\s+([\s\S]*?)\s*\?>$/

/** The opened XML file, as the browser parsed it. */
export class XmlDocument {
  /**
   * The top-level nodes: the `<?xml ...?>` declaration as a processing instruction, other
   * processing instructions, comments, the doctype and the root element.
   */
  readonly nodes: readonly Node[]
  /** The same nodes as a set, where walks up the tree stop. */
  readonly topLevel: ReadonlySet<Node>
  /** The exact text of the file. Only known for files the browser shows as plain text. */
  readonly rawText: string | null
  /** Why reading stopped, or null if the file is well-formed. */
  readonly error: ParseError | null
  /** The name of the file. */
  readonly fileName: string

  #stats: DocumentStats | undefined
  #sourceText: string | undefined

  /**
   * Creates a document from its parts. Use {@link XmlDocument.fromPage} in the content script.
   *
   * @param init - The parsed nodes and what is known about the file.
   */
  constructor(init: XmlDocumentInit) {
    const declaration = DECLARATION.exec(init.declaration)?.[1]
    const nodes = init.nodes.filter(isShown)
    if (declaration !== undefined) nodes.unshift(document.createProcessingInstruction("xml", declaration))
    this.nodes = nodes
    this.topLevel = new Set(nodes)
    this.rawText = init.rawText
    this.error = init.error
    this.fileName = init.fileName
  }

  /**
   * Takes the XML the browser has parsed out of the page, and leaves the page empty.
   *
   * @param page - The page the content script runs in.
   * @returns The document.
   * @throws When no reader understands the page, which cannot happen with the readers there are.
   */
  static fromPage(page: Document = document): XmlDocument {
    const reader = PAGE_READERS.find((candidate) => candidate.canRead(page))
    if (!reader) throw new Error("No reader understands this page")
    const content = reader.read(page)
    const { nodes, error } = extractParseError(content.nodes)
    const fileName = decodeURIComponent(page.location.pathname.split("/").pop() ?? "")
    return new XmlDocument({ ...content, nodes, error, fileName })
  }

  /**
   * How many elements the document has and how deeply they nest. Counted once, when first asked.
   *
   * @returns The counts.
   */
  get stats(): DocumentStats {
    this.#stats ??= countElements(this.nodes)
    return this.#stats
  }

  /**
   * The text of the file when it is known, or else the XML rebuilt from what the browser
   * parsed. Built once, when first asked.
   *
   * @returns The source text.
   */
  get sourceText(): string {
    if (this.rawText !== null) return this.rawText
    if (this.#sourceText === undefined) {
      const serializer = new XMLSerializer()
      this.#sourceText = this.nodes.map((node) => serializer.serializeToString(node)).join("\n")
    }
    return this.#sourceText
  }
}

/**
 * Counts the elements under some nodes and how deeply they nest.
 *
 * @param nodes - The top-level nodes.
 * @returns The counts.
 */
function countElements(nodes: readonly Node[]): DocumentStats {
  let elementCount = 0
  let depth = 0
  const visit = (element: Element, level: number): void => {
    elementCount++
    depth = Math.max(depth, level)
    for (const child of element.children) visit(child, level + 1)
  }
  for (const node of nodes) if (isElement(node)) visit(node, 1)
  return { elementCount, depth }
}
