/**
 * The lines of two files in the text they are compared in, and how they differ.
 *
 * @packageDocumentation
 */
import { type Diff, diffSequences } from "../../diff/sequence-diff";
import { Formatter } from "../../formats/core/formatter";
import type { OpenedFile } from "../../formats/core/language";
import type { Token } from "../../formats/core/token-sink";
import type { CompareText } from "../state/workspace";

/** The lines of both files in one of the texts that can be compared, and how they differ. */
export interface Compared {
  /** The tokens of each line, of the left file and of the right one. */
  readonly lines: readonly [left: readonly (readonly Token[])[], right: readonly (readonly Token[])[]];
  /** The text of each line, of the left file and of the right one. */
  readonly texts: readonly [left: readonly string[], right: readonly string[]];
  /** How the lines differ. */
  readonly diff: Diff;
  /** The keys of the unchanged runs shown in full. */
  readonly expanded: Set<number>;
}

/**
 * Compares the lines of two files.
 *
 * @param left - The first file.
 * @param right - The second file.
 * @param text - Whether their formatted text is compared, laid out as the view shows it and with its colours, or their source text.
 * @param indent - The indentation per level of the formatted text.
 * @returns The lines and how they differ, with every unchanged run hidden.
 */
export function compareFiles(
  left: OpenedFile<object>,
  right: OpenedFile<object>,
  text: CompareText,
  indent: string,
): Compared {
  const lines = [linesOf(left, text, indent), linesOf(right, text, indent)] as const;
  const texts = [lines[0].map(textOf), lines[1].map(textOf)] as const;
  return { lines, texts, diff: diffSequences(texts[0], texts[1]), expanded: new Set() };
}

/**
 * Returns the lines of a file in a text, as tokens.
 *
 * @param file - The file.
 * @param text - The formatted text or the source text.
 * @param indent - The indentation per level of the formatted text.
 * @returns The tokens of each line. A line of the source text is one plain token.
 */
function linesOf(file: OpenedFile<object>, text: CompareText, indent: string): Token[][] {
  if (text === "formatted") return new Formatter(file.syntax, indent).tokenLines(file.nodes);
  return file.sourceText.split(/\r\n|\r|\n/).map((line) => (line === "" ? [] : [{ kind: "plain", text: line }]));
}

/**
 * Returns the text of a line.
 *
 * @param tokens - The tokens of the line.
 * @returns Their text, joined.
 */
function textOf(tokens: readonly Token[]): string {
  return tokens.map((token) => token.text).join("");
}
