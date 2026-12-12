import type { BreakIndent, TokenKind, TokenSink } from "./token-sink";

/** A piece of a line: a token, or a break that starts a new line inside it. */
export type LinePiece =
  | {
      /** What the text is, which gives it its colour. */
      readonly kind: TokenKind;
      /** The text. */
      readonly text: string;
      /** How the lines after a line break in the text are indented. The default is `same`. */
      readonly breaks?: BreakIndent;
    }
  | {
      /** Whether the new line keeps the indentation of the line or goes one level deeper. */
      readonly lineBreak: "same" | "deeper";
    };

/**
 * What a node of the outline stands for.
 *
 * - `entry`: a key with its value, or an item of a list. It can be selected and has a path.
 * - `document`: one document of a file with several, under its `---` line.
 * - `line`: a comment, a directive or a `---` or `...` marker.
 */
export type OutlineNodeKind = "entry" | "document" | "line";

/**
 * One line of an outline, with the lines nested under it. YAML files are shown as one.
 *
 * @remarks
 * A language builds the outline from what its parser read, keeping comments and the spelling
 * of every scalar as written. Each node knows the pieces of its line, so writing it only
 * replays them. {@link JsonPaths} finds entries in any outline.
 */
export class OutlineNode {
  readonly kind: OutlineNodeKind;
  /** The node it is nested in, or null at the top level. */
  readonly parent: OutlineNode | null;
  /** The nodes nested under it. An entry with children is a block that can be folded. */
  readonly children: OutlineNode[] = [];
  /** What its line consists of. */
  readonly pieces: LinePiece[] = [];
  /** Its key in a map, its index in a list, or null for documents and lines. */
  key: string | number | null = null;
  /**
   * The key of the first pair of a map that is an item of a list, written on the item's line
   * as in `- name: web`. Paths through that key lead to the item.
   */
  mergedKey: string | null = null;
  /** The value written on its line, as in the file, when it is a scalar. */
  value: string | null = null;
  /** What the last line of a block consists of, such as `},` in JSON, or null without one. */
  closingPieces: LinePiece[] | null = null;

  /**
   * Creates an empty node.
   *
   * @param kind - What it stands for.
   * @param parent - The node it is nested in, or null at the top level.
   */
  constructor(kind: OutlineNodeKind, parent: OutlineNode | null) {
    this.kind = kind;
    this.parent = parent;
  }
}

/**
 * Writes the pieces of a line into a sink.
 *
 * @param pieces - The pieces, such as {@link OutlineNode.pieces}.
 * @param sink - Where the tokens go.
 */
export function writePieces(pieces: readonly LinePiece[], sink: TokenSink): void {
  for (const piece of pieces) {
    if ("lineBreak" in piece) sink.lineBreak(piece.lineBreak);
    else sink.token(piece.kind, piece.text, piece.breaks);
  }
}
