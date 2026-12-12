import type { Syntax } from "./syntax";
import { LinesSink, TextSink, type Token, type TokenSink } from "./token-sink";

/**
 * Where the lines of the view are in the formatted text, counted from 1.
 *
 * @typeParam N - The type of the nodes.
 */
export interface LineNumbers<N> {
  /** The first line of each node, such as an element's opening tag or the start of a comment. */
  readonly start: ReadonlyMap<N, number>;
  /** The last line of each block that has one, such as a closing tag. */
  readonly closingLine: ReadonlyMap<N, number>;
  /**
   * The last line of the text each node starts with. It is the first line, unless the text
   * goes on over several lines, such as a tag with an attribute on each line or a comment.
   */
  readonly lastOpeningLine: ReadonlyMap<N, number>;
  /** How many lines the formatted text has. */
  readonly count: number;
}

/** A piece of the formatted text: one line, or several that belong to one node, such as a comment. */
interface Entry<N> {
  /** The node the text belongs to. */
  readonly node: N;
  /** Whether the text is the last line of a block. */
  readonly isClosingLine: boolean;
  /** How many levels the text is indented by. */
  readonly depth: number;
  /** Writes the text. It has line breaks only when it covers several lines. */
  readonly write: (sink: TokenSink) => void;
}

/**
 * Writes a file as formatted text, laid out the way the view shows it. Used by the Copy buttons.
 *
 * @typeParam N - The type of the nodes.
 */
export class Formatter<N extends object> {
  readonly #syntax: Syntax<N>;
  readonly #indent: string;

  /**
   * Creates a formatter.
   *
   * @param syntax - How nodes are laid out and written.
   * @param indent - The indentation per level, such as two spaces.
   */
  constructor(syntax: Syntax<N>, indent: string) {
    this.#syntax = syntax;
    this.#indent = indent;
  }

  /**
   * Formats the top-level nodes of a file.
   *
   * @param nodes - The nodes.
   * @returns The formatted text, ending with a line break.
   */
  formatAll(nodes: readonly N[]): string {
    return nodes.flatMap((node) => this.#entries(node, 0).map((entry) => this.#text(entry) + "\n")).join("");
  }

  /**
   * Formats one node and everything inside it, starting at the left margin.
   *
   * @param node - The node.
   * @returns The formatted text, ending with a line break.
   */
  format(node: N): string {
    return this.formatAll([node]);
  }

  /**
   * Finds the line in the output of {@link Formatter.formatAll} where each node starts.
   *
   * @remarks
   * The view numbers its lines with these, so they match the text the Copy button gives.
   *
   * @param nodes - The top-level nodes.
   * @returns The line numbers.
   */
  lineNumbers(nodes: readonly N[]): LineNumbers<N> {
    const start = new Map<N, number>();
    const closingLine = new Map<N, number>();
    const lastOpeningLine = new Map<N, number>();
    let line = 1;
    for (const node of nodes) {
      for (const entry of this.#entries(node, 0)) {
        const lines = countLines(this.#text(entry));
        if (entry.isClosingLine) {
          closingLine.set(entry.node, line);
        } else if (!start.has(entry.node)) {
          start.set(entry.node, line);
          lastOpeningLine.set(entry.node, line + lines - 1);
        }
        line += lines;
      }
    }
    return { start, closingLine, lastOpeningLine, count: line - 1 };
  }

  /**
   * Formats the top-level nodes of a file into lines that keep the kind of each token, such as
   * to compare files with their colours.
   *
   * @param nodes - The nodes.
   * @returns The lines of the output of {@link Formatter.formatAll}, without the line break at the end.
   */
  tokenLines(nodes: readonly N[]): Token[][] {
    const sink = new LinesSink(this.#indent);
    for (const node of nodes) {
      for (const entry of this.#entries(node, 0)) sink.write(entry.depth, entry.write);
    }
    return sink.lines;
  }

  /**
   * Writes the text of an entry, indented.
   *
   * @param entry - The entry.
   * @returns Its text.
   */
  #text(entry: Entry<N>): string {
    return TextSink.write(entry.write, { indent: this.#indent.repeat(entry.depth), step: this.#indent });
  }

  /**
   * Formats one node and everything inside it into entries that know their node.
   *
   * @param node - The node to format.
   * @param depth - How many levels the node is indented by.
   * @returns The entries, in order.
   */
  #entries(node: N, depth: number): Entry<N>[] {
    const syntax = this.#syntax;
    const entry = (isClosingLine: boolean, write: (sink: TokenSink) => void): Entry<N> => ({
      node,
      isClosingLine,
      depth,
      write,
    });
    const first = entry(false, (sink) => {
      syntax.writeLine(node, sink);
    });
    const shape = syntax.shapeOf(node);
    if (shape.kind !== "block") return [first];
    const entries = [first, ...shape.children.flatMap((child) => this.#entries(child, depth + 1))];
    if (syntax.writeClosingLine) {
      entries.push(
        entry(true, (sink) => {
          syntax.writeClosingLine?.(node, sink);
        }),
      );
    }
    return entries;
  }
}

/**
 * Counts the lines of a text.
 *
 * @param text - The text.
 * @returns One more than the number of line breaks in it.
 */
function countLines(text: string): number {
  let count = 1;
  for (let at = text.indexOf("\n"); at >= 0; at = text.indexOf("\n", at + 1)) count++;
  return count;
}
