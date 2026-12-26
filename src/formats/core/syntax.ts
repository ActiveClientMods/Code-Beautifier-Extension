import type { TokenKind, TokenSink } from "./token-sink";

/**
 * How a node is laid out, in the view and in the text that Copy gives.
 *
 * @typeParam N - The type of the nodes of the language.
 */
export type Shape<N> =
  /** A line that is not an entry of its own, such as a comment. It cannot be selected. */
  | {
      /** Tells this shape apart from the others: a line that is no entry. */
      readonly kind: "line";
    }
  /** An entry on one line, such as `<a>text</a>` or `key: value`. */
  | {
      /** Tells this shape apart from the others: an entry on one line. */
      readonly kind: "leaf";
    }
  /** An entry whose children go on lines of their own, so it can be folded. */
  | {
      /** Tells this shape apart from the others: an entry that can be folded. */
      readonly kind: "block";
      /** The children, each on lines of its own. */
      readonly children: readonly N[];
    };

/** A file embedded in another one, such as a PDF stored as base64 in an e-invoice. */
export interface Attachment {
  /** The name it is saved under. */
  readonly fileName: string;
  /** The type it says it has, such as `application/pdf`. */
  readonly mimeType: string;
  /** Its content, in base64. */
  readonly base64: string;
}

/**
 * Writes entries in another language, such as YAML as JSON.
 *
 * @typeParam N - The type of the nodes of the language.
 */
export interface Conversion<N> {
  /** The other language, such as `JSON`. */
  readonly name: string;

  /**
   * Writes an entry, or the whole file, in the other language.
   *
   * @param node - The entry, or null for the whole file.
   * @param indent - The indentation per level.
   * @returns The text, ending with a line break.
   * @throws When the file cannot be read as data, such as JSON with an error.
   */
  convert(node: N | null, indent: string): string;
}

/**
 * Something wrong or unusual in the content of a file that is well-formed.
 *
 * @typeParam N - The type of the nodes of the language.
 */
export interface Finding<N> {
  /** What it is. */
  readonly text: string;
  /** The entry it is about. */
  readonly node: N;
  /** The rule it breaks, such as `BR-CO-16`, or an empty string if it breaks none. */
  readonly rule: string;
}

/**
 * What checking the content of a file found, such as the sums of an e-invoice.
 *
 * @typeParam N - The type of the nodes of the language.
 */
export interface Checks<N> {
  /** What is wrong. */
  readonly findings: readonly Finding<N>[];
  /** What is unusual, but allowed. */
  readonly hints: readonly Finding<N>[];
  /** How many checks were done. */
  readonly done: number;
  /** What was not checked, each with the reason, in words. */
  readonly skipped: readonly string[];
}

/** What an entry is called: an XML element, a YAML entry or a JSON value. */
export type EntryKind = "element" | "entry" | "value";

/** How paths are written: XPath in XML, JSONPath in YAML and JSON. */
export type PathKind = "xpath" | "path";

/** One step of the path of an entry, as the bar at the bottom shows it. */
export interface PathStep {
  /** The step, such as `item[2]` or `containers`. */
  readonly text: string;
  /** What tells the entry apart, such as its `id`, or an empty string. */
  readonly label: string;
}

/**
 * How a language names the place of an entry, and finds the entry again.
 *
 * @typeParam N - The type of the nodes of the language.
 */
export interface PathSyntax<N> {
  /** What kind of path it is, which names it on buttons and in the search box. */
  readonly kind: PathKind;
  /** A path shown in tooltips, such as `/orders/order[2]/items`. */
  readonly example: string;
  /** A query that selects several entries, shown in the search box's tooltip. */
  readonly queryExample: string;

  /**
   * Returns the last step of the path of an entry.
   *
   * @param node - An entry.
   * @returns The step.
   */
  stepOf(node: N): PathStep;

  /**
   * Returns the whole path of an entry.
   *
   * @param node - An entry.
   * @returns The path.
   */
  pathOf(node: N): string;

  /**
   * Tells whether text in the search box is a path rather than a search.
   *
   * @param text - The text.
   * @returns Whether it is a path.
   */
  isPath(text: string): boolean;

  /**
   * Finds the entries a path or query selects.
   *
   * @param path - The path, such as `/orders/order[2]`, or a query that selects several
   *   entries, such as `//order[@status='open']`.
   * @returns The entries in the order of the file, empty if nothing matches, or null if the
   *   path cannot be read.
   */
  findAll(path: string): readonly N[] | null;
}

/**
 * What the view, Copy and search need to know about the nodes of a language.
 *
 * @remarks
 * This is the one interface a new language implements, besides opening its files. Everything
 * else, such as folding, search, line numbers, paths in the status bar and Copy, works the
 * same for every language. A language writes its lines into a {@link TokenSink}, so the view
 * and Copy always agree.
 *
 * Methods use method syntax so that a `Syntax<Node>` can be used where a `Syntax<object>` is
 * expected.
 *
 * @typeParam N - The type of the nodes of the language, such as `Node` for XML.
 */
export interface Syntax<N extends object> {
  /** What an entry is called. */
  readonly entryKind: EntryKind;
  /** How paths of entries are written and read. */
  readonly paths: PathSyntax<N>;
  /** Another language entries can be copied as. Languages without one leave this out. */
  readonly conversion?: Conversion<N>;

  /**
   * Returns how a node is laid out.
   *
   * @param node - A node.
   * @returns Its shape.
   */
  shapeOf(node: N): Shape<N>;

  /**
   * Returns the node a node is inside of.
   *
   * @param node - A node.
   * @returns Its parent, or null at the top level.
   */
  parentOf(node: N): N | null;

  /**
   * Writes the line of a node: the only line of a line or leaf, the first line of a block.
   *
   * @param node - The node.
   * @param sink - Where the tokens go.
   */
  writeLine(node: N, sink: TokenSink): void;

  /**
   * Writes the last line of a block, such as a closing tag. Languages whose blocks end
   * without a line of their own leave this out.
   *
   * @param node - A block.
   * @param sink - Where the tokens go.
   */
  writeClosingLine?(node: N, sink: TokenSink): void;

  /**
   * Tells why a leaf is shown exactly as in the file instead of formatted, if it is.
   *
   * @param node - A leaf.
   * @returns The reason, shown as a tooltip, or null if the leaf is formatted.
   */
  verbatimReason?(node: N): string | null;

  /**
   * Returns a hint about a token, shown while the pointer rests on it, such as the namespace a
   * prefix stands for. Languages without hints leave this out.
   *
   * @param node - The entry whose line the token is on.
   * @param kind - What the token is.
   * @param text - The token's text.
   * @returns The hint, or null if the token has none.
   */
  tokenHint?(node: N, kind: TokenKind, text: string): string | null;

  /**
   * Says what an entry is in the format of the file, such as `BT-1 Invoice number` in an
   * e-invoice. Languages without such formats leave this out.
   *
   * @param node - An entry.
   * @returns What it is, or null if the format doesn't say.
   */
  describe?(node: N): string | null;

  /**
   * Checks the sums in the file, such as the totals of an e-invoice. Languages without such
   * formats leave this out.
   *
   * @returns What was found, or null if the file has no sums to check.
   */
  checkSums?(): Checks<N> | null;

  /**
   * Returns the file a line holds, if it is an embedded file.
   *
   * @param node - A line.
   * @returns The file, or null.
   */
  attachmentOf?(node: N): Attachment | null;

  /**
   * Returns the value of an entry as plain text, for Copy text: without markup, quotes or
   * escapes. Languages without values leave this out.
   *
   * @param node - An entry.
   * @returns The text, or null if the entry holds other entries rather than a value.
   */
  textOf?(node: N): string | null;
}
