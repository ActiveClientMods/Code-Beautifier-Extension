import type { PathSyntax, Shape, Syntax } from "../language/syntax"
import type { TokenSink } from "../language/token-sink"
import type { OutlineNode } from "../language/outline-node"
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

  /**
   * Creates the syntax of one file.
   *
   * @param nodes - The top-level nodes of the file, where paths start.
   */
  constructor(nodes: readonly OutlineNode[]) {
    this.paths = new JsonPaths(nodes)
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
    for (const piece of node.pieces) {
      if ("lineBreak" in piece) sink.lineBreak(piece.lineBreak)
      else sink.token(piece.kind, piece.text, piece.breaks)
    }
  }
}
