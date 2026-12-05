import type { BreakIndent, TokenKind } from "../language/token-sink"

/** A piece of a line: a token, or a break that starts a new line inside it. */
export type LinePiece =
  | { readonly kind: TokenKind; readonly text: string; readonly breaks?: BreakIndent }
  | { readonly lineBreak: "same" | "deeper" }

/**
 * What a node of the outline stands for.
 *
 * - `entry`: a key with its value, or an item of a list. It can be selected and has a path.
 * - `document`: one document of a file with several, under its `---` line.
 * - `line`: a comment, a directive or a `---` or `...` marker.
 */
export type YamlNodeKind = "entry" | "document" | "line"

/**
 * One line of the YAML outline, with the lines nested under it.
 *
 * @remarks
 * The outline is built from the parser's concrete syntax tree, so it keeps comments, anchors,
 * tags and the quoting of every scalar as they are written. Each node knows the pieces of its
 * line, so writing it only replays them.
 */
export class YamlNode {
  readonly kind: YamlNodeKind
  /** The node it is nested in, or null at the top level. */
  readonly parent: YamlNode | null
  /** The nodes nested under it. An entry with children is a block that can be folded. */
  readonly children: YamlNode[] = []
  /** What its line consists of. */
  readonly pieces: LinePiece[] = []
  /** Its key in a map, its index in a list, or null for documents and lines. */
  key: string | number | null = null
  /**
   * The key of the first pair of a map that is an item of a list, written on the item's line
   * as in `- name: web`. Paths through that key lead to the item.
   */
  mergedKey: string | null = null
  /** The value written on its line, as in the file, when it is a scalar. */
  value: string | null = null

  /**
   * Creates an empty node.
   *
   * @param kind - What it stands for.
   * @param parent - The node it is nested in, or null at the top level.
   */
  constructor(kind: YamlNodeKind, parent: YamlNode | null) {
    this.kind = kind
    this.parent = parent
  }
}
