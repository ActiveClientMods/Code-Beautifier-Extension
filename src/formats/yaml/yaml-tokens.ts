/**
 * What the tokens of yaml's parser hold: the kinds of scalars, keys, comments, and the text of block scalars.
 *
 * @packageDocumentation
 */

import { CST } from "yaml";
import type { TokenKind } from "../core/token-sink";

/** Plain scalars the core schema reads as null or a boolean. */
const KEYWORD = /^(?:~|null|Null|NULL|true|True|TRUE|false|False|FALSE)$/;

/** Plain scalars the core schema reads as a number. */
const NUMBER =
  /^(?:[-+]?(?:\d+|0o[0-7]+|0x[\dA-Fa-f]+)|[-+]?(?:\.\d+|\d+(?:\.\d*)?)(?:[eE][-+]?\d+)?|[-+]?\.(?:inf|Inf|INF)|\.(?:nan|NaN|NAN))$/;

/** A key with its value in a block map, rather than comments at its end. */
export type Pair = Extract<CST.BlockMap["items"][number], { sep: CST.SourceToken[] }>;

/**
 * Returns the comments among tokens.
 *
 * @param tokens - The tokens.
 * @returns The text of each comment.
 */
export function commentsIn(tokens: readonly CST.SourceToken[]): string[] {
  return tokens.filter((token) => token.type === "comment").map((token) => token.source);
}

/**
 * Tells whether a token is a single piece of the source, such as an indicator or a comment.
 *
 * @param token - The token.
 * @returns Whether it is one.
 */
export function isSourceToken(token: CST.Token): token is CST.SourceToken {
  return !CST.isScalar(token) && !CST.isCollection(token) && "source" in token;
}

/**
 * Tells whether a token is a scalar written in flow style, or an alias.
 *
 * @param token - The token.
 * @returns Whether it is one.
 */
export function isFlowScalar(token: CST.Token): token is CST.FlowScalar {
  return (
    token.type === "scalar" ||
    token.type === "single-quoted-scalar" ||
    token.type === "double-quoted-scalar" ||
    token.type === "alias"
  );
}

/**
 * Tells whether the first pair of a map in a list can go on the item's line.
 *
 * @remarks
 * The other keys of the map are indented one level deeper than the item. A value on more than
 * one line, a block value or a comment would end up less indented than the map, so such pairs
 * stay on lines of their own.
 *
 * @param pair - The first pair of the map.
 * @returns Whether it can.
 */
export function isCompact(pair: Pair): boolean {
  const { key, value } = pair;
  if (pair.explicitKey === true || !key || !isFlowScalar(key) || key.source.includes("\n")) return false;
  if ([...pair.start, ...pair.sep].some((token) => token.type === "comment")) return false;
  if (!value) return true;
  if (isFlowScalar(value)) return !value.source.includes("\n");
  return value.type === "flow-collection" && !CST.stringify(value).includes("#");
}

/**
 * Returns what kind of token a flow scalar is: a string, a number, a keyword or an alias.
 *
 * @param scalar - The scalar.
 * @returns Its kind.
 */
export function scalarKind(scalar: CST.FlowScalar): TokenKind {
  if (scalar.type === "alias") return "anchor";
  if (scalar.type !== "scalar") return "value";
  if (KEYWORD.test(scalar.source)) return "keyword";
  return NUMBER.test(scalar.source) ? "number" : "value";
}

/**
 * Returns a key as paths name it: plain and quoted keys without quotes and escapes, other keys
 * as written.
 *
 * @param key - The key's token.
 * @returns The key.
 */
export function keyText(key: CST.Token): string {
  if (key.type === "alias" || !CST.isScalar(key)) return CST.stringify(key).trim();
  return CST.resolveAsScalar(key).value;
}

/**
 * Removes the indentation of the lines after the first of a multi-line scalar.
 *
 * @remarks
 * In flow scalars, the spaces at the start of a continuation line are not part of the value,
 * so the lines can be indented anew.
 *
 * @param source - The scalar as written in the file.
 * @returns The scalar, with its continuation lines not indented.
 */
export function reflow(source: string): string {
  if (!source.includes("\n")) return source;
  return source
    .split("\n")
    .map((line, index) => (index === 0 ? line : line.trimStart()))
    .join("\n");
}

/**
 * Removes the indentation that the lines after the first share, keeping how they are indented
 * relative to each other.
 *
 * @param text - The text.
 * @returns The text, dedented.
 */
export function dedentRest(text: string): string {
  const [first = "", ...rest] = text.split("\n");
  const indents = rest.filter((line) => line.trim()).map((line) => line.length - line.trimStart().length);
  const shared = indents.length > 0 ? Math.min(...indents) : 0;
  return [first, ...rest.map((line) => line.slice(shared))].join("\n");
}

/**
 * Returns the content of a block scalar without its indentation.
 *
 * @remarks
 * Lines keep the spaces they have beyond the content's indentation. Empty lines at the end
 * only matter with the `+` chomping indicator, so they are dropped otherwise.
 *
 * @param scalar - The block scalar.
 * @param header - Its header, such as `|` or `>-`.
 * @returns The content's lines, joined.
 */
export function blockScalarBody(scalar: CST.BlockScalar, header: string): string {
  const lines = scalar.source.split("\n");
  if (lines.at(-1) === "") lines.pop();
  if (!header.includes("+")) while (lines.length > 0 && !lines.at(-1)?.trim()) lines.pop();
  const firstContent = lines.find((line) => line.trim());
  const detected = firstContent === undefined ? 0 : firstContent.length - firstContent.trimStart().length;
  const explicit = Number(/[1-9]/.exec(header)?.[0] ?? 0);
  const indent = explicit > 0 ? Math.min(detected, scalar.indent + explicit) : detected;
  return lines.map((line) => (line.trim() ? line.slice(indent) : line.slice(Math.min(indent, line.length)))).join("\n");
}
