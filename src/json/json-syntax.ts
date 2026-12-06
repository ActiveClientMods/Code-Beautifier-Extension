import { parseJson, toYaml } from "../language/convert"
import { JsonPaths } from "../language/json-path"
import { dataAt } from "../language/outline-data"
import { type OutlineNode, writePieces } from "../language/outline-node"
import type { Conversion, PathSyntax, Shape, Syntax } from "../language/syntax"
import type { TokenSink } from "../language/token-sink"

const LEAF: Shape<OutlineNode> = { kind: "leaf" }

/**
 * How JSON is outlined and written: every value is an entry, and an object or array with
 * values in it is a block that ends with its closing bracket.
 */
export class JsonSyntax implements Syntax<OutlineNode> {
  readonly entryNoun = ["value", "values"] as const
  readonly paths: PathSyntax<OutlineNode>
  /** Copies values as YAML. */
  readonly conversion: Conversion<OutlineNode> = {
    name: "YAML",
    convert: (node, indent) => toYaml(this.#dataOf(node), indent),
  }
  readonly #text: string
  /** The data of the file, once it is first needed. */
  #data: { readonly value: unknown } | null = null

  /**
   * Creates the syntax of one file.
   *
   * @param nodes - The top-level nodes of the file, where paths start.
   * @param text - The text of the file.
   */
  constructor(nodes: readonly OutlineNode[], text: string) {
    this.paths = new JsonPaths(nodes)
    this.#text = text
  }

  /**
   * Returns how a node is laid out: a value with values in it is a block.
   *
   * @param node - A node.
   * @returns Its shape.
   */
  shapeOf(node: OutlineNode): Shape<OutlineNode> {
    return node.children.length > 0 ? { kind: "block", children: node.children } : LEAF
  }

  /**
   * Returns the object or array a value is in.
   *
   * @param node - A node.
   * @returns Its parent, or null at the top.
   */
  parentOf(node: OutlineNode): OutlineNode | null {
    return node.parent
  }

  /**
   * Writes the line of a value, or the first line of an object or array.
   *
   * @param node - The node.
   * @param sink - Where the tokens go.
   */
  writeLine(node: OutlineNode, sink: TokenSink): void {
    writePieces(node.pieces, sink)
  }

  /**
   * Writes the closing bracket of an object or array, with the comma after it.
   *
   * @param node - A block.
   * @param sink - Where the tokens go.
   */
  writeClosingLine(node: OutlineNode, sink: TokenSink): void {
    writePieces(node.closingPieces ?? [], sink)
  }

  /**
   * Returns a value as plain text: a string without its quotes and escapes, anything else as
   * written.
   *
   * @param node - A value.
   * @returns The text, or null for an object or an array.
   */
  textOf(node: OutlineNode): string | null {
    const { value } = node
    if (value === null) return null
    return value.startsWith('"') ? (JSON.parse(value) as string) : value
  }

  /**
   * Returns the data of a value or of the whole file.
   *
   * @param node - The value, or null for the whole file.
   * @returns The data.
   * @throws SyntaxError when the file is not valid JSON.
   */
  #dataOf(node: OutlineNode | null): unknown {
    this.#data ??= { value: parseJson(this.#text) }
    return node ? dataAt(node, this.#data.value) : this.#data.value
  }
}
