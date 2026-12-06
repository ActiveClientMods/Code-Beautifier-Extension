import type { PathSyntax, Shape, Syntax } from "../language/syntax"
import type { TokenSink } from "../language/token-sink"
import type { YamlNode } from "./yaml-node"
import { YamlPaths } from "./yaml-paths"

const LINE: Shape<YamlNode> = { kind: "line" }
const LEAF: Shape<YamlNode> = { kind: "leaf" }

/**
 * How YAML is outlined and written: keys and list items are entries, comments and markers are lines.
 *
 * @remarks
 * Blocks end where their indentation ends, so they have no closing line.
 */
export class YamlSyntax implements Syntax<YamlNode> {
  readonly entryNoun = ["entry", "entries"] as const
  readonly paths: PathSyntax<YamlNode>

  /**
   * Creates the syntax of one file.
   *
   * @param nodes - The top-level nodes of the file, where paths start.
   */
  constructor(nodes: readonly YamlNode[]) {
    this.paths = new YamlPaths(nodes)
  }

  /**
   * Returns how a node is laid out: an entry or document with children is a block.
   *
   * @param node - A node.
   * @returns Its shape.
   */
  shapeOf(node: YamlNode): Shape<YamlNode> {
    if (node.kind === "line") return LINE
    return node.children.length > 0 ? { kind: "block", children: node.children } : LEAF
  }

  /**
   * Returns the node a node is nested in.
   *
   * @param node - A node.
   * @returns Its parent, or null at the top level.
   */
  parentOf(node: YamlNode): YamlNode | null {
    return node.parent
  }

  /**
   * Writes the line of a node, as it was built from the file.
   *
   * @param node - The node.
   * @param sink - Where the tokens go.
   */
  writeLine(node: YamlNode, sink: TokenSink): void {
    for (const piece of node.pieces) {
      if ("lineBreak" in piece) sink.lineBreak(piece.lineBreak)
      else sink.token(piece.kind, piece.text, piece.breaks)
    }
  }
}
