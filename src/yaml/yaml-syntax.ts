import type { Document } from "yaml"
import { toJson } from "../language/convert"
import { dataAt, scalarText } from "../language/outline-data"
import type { Conversion, PathSyntax, Shape, Syntax } from "../language/syntax"
import type { TokenSink } from "../language/token-sink"
import { type OutlineNode, writePieces } from "../language/outline-node"
import { JsonPaths } from "../language/json-path"

const LINE: Shape<OutlineNode> = { kind: "line" }
const LEAF: Shape<OutlineNode> = { kind: "leaf" }

/**
 * How YAML is outlined and written: keys and list items are entries, comments and markers are lines.
 *
 * @remarks
 * Blocks end where their indentation ends, so they have no closing line.
 */
export class YamlSyntax implements Syntax<OutlineNode> {
  readonly entryNoun = ["entry", "entries"] as const
  readonly paths: PathSyntax<OutlineNode>
  /** Copies entries as JSON. A file with several documents becomes a list of them. */
  readonly conversion: Conversion<OutlineNode> = {
    name: "JSON",
    convert: (node, indent) => toJson(this.#dataOf(node), indent),
  }
  readonly #documents: readonly Document[]
  /** The data of the file, once it is first needed. */
  #data: { readonly value: unknown } | null = null

  /**
   * Creates the syntax of one file.
   *
   * @param nodes - The top-level nodes of the file, where paths start.
   * @param documents - The documents of the file, as the `yaml` library composed them.
   */
  constructor(nodes: readonly OutlineNode[], documents: readonly Document[]) {
    this.paths = new JsonPaths(nodes)
    this.#documents = documents
  }

  /**
   * Returns how a node is laid out: an entry or document with children is a block.
   *
   * @param node - A node.
   * @returns Its shape.
   */
  shapeOf(node: OutlineNode): Shape<OutlineNode> {
    if (node.kind === "line") return LINE
    return node.children.length > 0 ? { kind: "block", children: node.children } : LEAF
  }

  /**
   * Returns the node a node is nested in.
   *
   * @param node - A node.
   * @returns Its parent, or null at the top level.
   */
  parentOf(node: OutlineNode): OutlineNode | null {
    return node.parent
  }

  /**
   * Writes the line of a node, as it was built from the file.
   *
   * @param node - The node.
   * @param sink - Where the tokens go.
   */
  writeLine(node: OutlineNode, sink: TokenSink): void {
    writePieces(node.pieces, sink)
  }

  /**
   * Returns the value of an entry as plain text, such as the content of a block scalar.
   *
   * @param node - An entry.
   * @returns The text, or null if the entry holds a map or a list.
   */
  textOf(node: OutlineNode): string | null {
    return node.kind === "entry" ? scalarText(node, dataAt(node, this.#fileData())) : null
  }

  /**
   * Returns the data of an entry or of the whole file.
   *
   * @param node - The entry, or null for the whole file.
   * @returns The data.
   * @throws When the data cannot be built.
   */
  #dataOf(node: OutlineNode | null): unknown {
    const file = this.#fileData()
    const data = node ? dataAt(node, file) : file
    if (data === undefined) throw new Error("The data of this YAML cannot be read")
    return data
  }

  /**
   * Returns the data of the file, with aliases filled in.
   *
   * @returns The value of its document, or a list with the value of each document. Undefined
   *   if the data cannot be built, such as for a file with too many aliases.
   */
  #fileData(): unknown {
    if (!this.#data) {
      let value: unknown
      try {
        const values = this.#documents.map((document) => document.toJS() as unknown)
        value = values.length === 1 ? values[0] : values
      } catch {
        value = undefined
      }
      this.#data = { value }
    }
    return this.#data.value
  }
}
