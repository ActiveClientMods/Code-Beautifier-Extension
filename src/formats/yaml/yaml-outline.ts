import { CST } from "yaml";
import { OutlineNode } from "../core/outline-node";
import type { TokenKind } from "../core/token-sink";
import { writeFlow, writeSourceTokens } from "./yaml-inline";
import { type Comments, LineBuilder } from "./yaml-line";
import {
  blockScalarBody,
  commentsIn,
  dedentRest,
  isCompact,
  isFlowScalar,
  isSourceToken,
  keyText,
  type Pair,
  reflow,
  scalarKind,
} from "./yaml-tokens";

/** The outline of a YAML file and its counts. */
export interface YamlOutline {
  /** The top-level nodes. */
  readonly nodes: readonly OutlineNode[];
  /** How many keys and list items there are. */
  readonly entries: number;
  /** How deeply they nest, where the top level is level 1. */
  readonly depth: number;
}

/**
 * Builds the outline of a YAML file from the tokens of `yaml`'s parser.
 *
 * @remarks
 * Every key with its value and every list item becomes an entry. A map or a list under it
 * becomes its children, everything else goes on its line, as written in the file. Comments
 * become lines of their own, or stay at the end of the line they are on. The indentation is
 * not kept: the view and Copy indent by level.
 *
 * @param tokens - The tokens of the whole file.
 * @param step - The indentation per level that Copy uses.
 * @returns The outline.
 */
export function buildOutline(tokens: readonly CST.Token[], step: string): YamlOutline {
  return new OutlineBuilder(step).build(tokens);
}

/** Builds the outline, keeping count of the entries. */
class OutlineBuilder {
  /** What follows a list item's `-`, so a map written on its line lines up with its other keys. */
  readonly #dashGap: string;
  /** How many spaces Copy indents a level by. */
  readonly #stepLength: number;
  #entries = 0;
  #depth = 0;

  /**
   * Creates a builder.
   *
   * @param step - The indentation per level that Copy uses.
   */
  constructor(step: string) {
    this.#dashGap = " ".repeat(Math.max(1, step.length - 1));
    this.#stepLength = step.length;
  }

  /**
   * Builds the outline of a file.
   *
   * @param tokens - The tokens of the whole file.
   * @returns The outline.
   */
  build(tokens: readonly CST.Token[]): YamlOutline {
    const nodes: OutlineNode[] = [];
    const isMultiDocument = tokens.filter((token) => token.type === "document").length > 1;
    let index = 0;
    for (const token of tokens) {
      if (token.type === "comment") nodes.push(lineOf(null, "comment", token.source));
      else if (token.type === "directive") nodes.push(lineOf(null, "keyword", token.source));
      else if (token.type === "doc-end") nodes.push(...this.#documentEnd(token));
      else if (token.type === "document") nodes.push(...this.#document(token, isMultiDocument, ++index));
    }
    return { nodes, entries: this.#entries, depth: this.#depth };
  }

  /**
   * Builds a document.
   *
   * @remarks
   * In a file with several documents, each one is a block under its `---` line. In a file with
   * one, its content is the top level, after the `---` line if it has one.
   *
   * @param document - The document's token.
   * @param isMultiDocument - Whether the file has more than one document.
   * @param index - Which document it is, counted from 1.
   * @returns The nodes it adds to the top level.
   */
  #document(document: CST.Document, isMultiDocument: boolean, index: number): OutlineNode[] {
    const line = new LineBuilder(this.#dashGap);
    const comments: Comments = { before: [], inside: [] };
    const hasStart = document.start.some((token) => token.type === "doc-start");
    if (isMultiDocument && !hasStart) line.word("punctuation", "---");
    writeSourceTokens(document.start, line, comments);
    const holder = isMultiDocument ? new OutlineNode("document", null) : null;
    if (holder) holder.key = index;
    const children: OutlineNode[] = [];
    let value: string | null = null;
    const content = document.value;
    const isBlock = content?.type === "block-map" || content?.type === "block-seq";
    if (isBlock) {
      children.push(...this.#collection(content, holder, 1));
    } else if (content) {
      value = this.#inlineValue(content, line, comments);
      this.#count(1);
    }
    const after = (document.end ?? []).filter((token) => token.type === "comment").map((token) => token.source);
    const top: OutlineNode[] = linesOf(null, comments.before);
    const node = holder ?? startLine(hasStart || !line.isEmpty, content !== undefined && !isBlock);
    if (node) {
      node.pieces.push(...line.finish());
      node.value = value;
      top.push(node);
    }
    const rest = [...linesOf(holder, comments.inside), ...children, ...linesOf(holder, after)];
    if (holder) holder.children.push(...rest);
    else top.push(...rest);
    return top;
  }

  /**
   * Builds the `...` line that ends a document.
   *
   * @param token - Its token.
   * @returns The line, and comments on lines after it.
   */
  #documentEnd(token: CST.DocumentEnd): OutlineNode[] {
    const line = new LineBuilder(this.#dashGap);
    const comments: Comments = { before: [], inside: [] };
    line.word("punctuation", token.source);
    writeSourceTokens(token.end ?? [], line, comments);
    const node = new OutlineNode("line", null);
    node.pieces.push(...line.finish());
    return [node, ...linesOf(null, comments.inside)];
  }

  /**
   * Builds the entries of a block map or a block sequence.
   *
   * @param token - The map or sequence.
   * @param parent - The node they are nested in.
   * @param level - Their level, where the top level is 1.
   * @returns The entries and the comment lines among them.
   */
  #collection(token: CST.BlockMap | CST.BlockSequence, parent: OutlineNode | null, level: number): OutlineNode[] {
    if (token.type === "block-map") return this.#mapItems(token.items, parent, level);
    const nodes: OutlineNode[] = [];
    let index = 0;
    for (const item of token.items) {
      // Comments after the last item come as an item without a dash
      if (item.value || item.start.some((each) => each.type === "seq-item-ind")) {
        nodes.push(...this.#sequenceItem(item, index++, parent, level));
      } else {
        nodes.push(...linesOf(parent, commentsIn(item.start)));
      }
    }
    return nodes;
  }

  /**
   * Builds the keys of a block map with their values.
   *
   * @param items - The items of the map.
   * @param parent - The node they are nested in.
   * @param level - Their level.
   * @returns The entries and the comment lines among them.
   */
  #mapItems(items: readonly CST.BlockMap["items"][number][], parent: OutlineNode | null, level: number): OutlineNode[] {
    return items.flatMap((item) =>
      item.sep === undefined ? linesOf(parent, commentsIn(item.start)) : this.#mapItem(item, parent, level),
    );
  }

  /**
   * Builds a key with its value.
   *
   * @param item - The item of the block map, which has a key.
   * @param parent - The node it is nested in.
   * @param level - Its level.
   * @returns It and the comments around it.
   */
  #mapItem(item: Pair, parent: OutlineNode | null, level: number): OutlineNode[] {
    const line = new LineBuilder(this.#dashGap);
    const comments: Comments = { before: [], inside: [] };
    const entry = new OutlineNode("entry", parent);
    this.#count(level);
    entry.key = this.#pairInto(item, line, comments);
    const { value } = item;
    let children: OutlineNode[] = [];
    if (value?.type === "block-map" || value?.type === "block-seq")
      children = this.#collection(value, entry, level + 1);
    else if (value) entry.value = this.#inlineValue(value, line, comments);
    return placed(entry, line, comments, children);
  }

  /**
   * Builds a list item.
   *
   * @remarks
   * When the item is a map whose first key has a short value, that pair goes on the item's
   * line, as in `- name: web`, and the other keys are its children.
   *
   * @param item - The item of the block sequence.
   * @param index - Its index in the list.
   * @param parent - The node it is nested in.
   * @param level - Its level.
   * @returns It and the comments around it.
   */
  #sequenceItem(
    item: CST.BlockSequence["items"][number],
    index: number,
    parent: OutlineNode | null,
    level: number,
  ): OutlineNode[] {
    const line = new LineBuilder(this.#dashGap);
    const comments: Comments = { before: [], inside: [] };
    const entry = new OutlineNode("entry", parent);
    entry.key = index;
    this.#count(level);
    writeSourceTokens(item.start, line, comments);
    const { value } = item;
    let children: OutlineNode[] = [];
    const [first, ...rest] = value?.type === "block-map" ? value.items : [];
    if (first?.sep !== undefined && isCompact(first)) {
      this.#count(level + 1);
      entry.mergedKey = this.#pairInto(first, line, comments);
      if (first.value) entry.value = this.#inlineValue(first.value, line, comments);
      children = this.#mapItems(rest, entry, level + 1);
    } else if (value?.type === "block-map" || value?.type === "block-seq") {
      children = this.#collection(value, entry, level + 1);
    } else if (value) {
      entry.value = this.#inlineValue(value, line, comments);
    }
    return placed(entry, line, comments, children);
  }

  /**
   * Writes the key of a pair and the `:` after it.
   *
   * @param item - The pair.
   * @param line - The line it goes on.
   * @param comments - Where comments go.
   * @returns The key, as paths name it.
   */
  #pairInto(item: Pair, line: LineBuilder, comments: Comments): string {
    writeSourceTokens(item.start, line, comments);
    const { key } = item;
    if (key) this.#key(key, line, comments);
    writeSourceTokens(item.sep, line, comments, item.explicitKey === true);
    return key ? keyText(key) : "";
  }

  /**
   * Writes a key.
   *
   * @param key - The key's token.
   * @param line - The line it goes on.
   * @param comments - Where comments go.
   */
  #key(key: CST.Token, line: LineBuilder, comments: Comments): void {
    if (key.type === "block-map" || key.type === "block-seq") {
      line.word("plain", dedentRest(CST.stringify(key).trimEnd()), "deeper");
    } else if (isFlowScalar(key)) {
      line.word(key.type === "alias" ? "anchor" : "key", reflow(key.source), "deeper");
      writeSourceTokens(key.end ?? [], line, comments);
    } else {
      this.#inlineValue(key, line, comments);
    }
  }

  /**
   * Writes a value that goes on its entry's line: a scalar, an alias or a flow collection.
   *
   * @param value - The value's token.
   * @param line - The line it goes on.
   * @param comments - Where comments go.
   * @returns The scalar as written in the file, or null for other values.
   */
  #inlineValue(value: CST.Token, line: LineBuilder, comments: Comments): string | null {
    if (isFlowScalar(value)) {
      const text = reflow(value.source);
      line.word(scalarKind(value), text, "deeper");
      writeSourceTokens(value.end ?? [], line, comments);
      return value.type === "alias" ? null : text;
    }
    if (value.type === "block-scalar") {
      const props = value.props.filter(isSourceToken);
      const header = props.find((token) => token.type === "block-scalar-header")?.source ?? "|";
      // An indentation indicator counts from the parent's indentation, which Copy changes.
      line.word("punctuation", header.replace(/[1-9]/, String(this.#stepLength)));
      writeSourceTokens(
        props.filter((token) => token.type !== "block-scalar-header"),
        line,
        comments,
      );
      line.body(blockScalarBody(value, header));
      return null;
    }
    if (value.type === "flow-collection") writeFlow(value, line, comments);
    return null;
  }

  /**
   * Counts an entry.
   *
   * @param level - Its level, where the top level is 1.
   */
  #count(level: number): void {
    this.#entries++;
    this.#depth = Math.max(this.#depth, level);
  }
}

/**
 * Creates the line a document of a file with one document starts with, if it has one.
 *
 * @param hasText - Whether there is something on it, such as `---` or a value.
 * @param isValue - Whether the document is a value on that line, such as a lone scalar.
 * @returns The line, or null if there is nothing on it.
 */
function startLine(hasText: boolean, isValue: boolean): OutlineNode | null {
  if (!hasText) return null;
  return new OutlineNode(isValue ? "entry" : "line", null);
}

/**
 * Puts an entry in its place among the comments around it.
 *
 * @param entry - The entry.
 * @param line - Its line.
 * @param comments - The comments found while its line was built.
 * @param children - Its children.
 * @returns The comments before it, the entry, and its comments inside if it has no children to go before.
 */
function placed(entry: OutlineNode, line: LineBuilder, comments: Comments, children: OutlineNode[]): OutlineNode[] {
  entry.pieces.push(...line.finish());
  const nodes = [...linesOf(entry.parent, comments.before), entry];
  if (children.length > 0) entry.children.push(...linesOf(entry, comments.inside), ...children);
  else nodes.push(...linesOf(entry.parent, comments.inside));
  return nodes;
}

/**
 * Creates a line with one token.
 *
 * @param parent - The node it is nested in.
 * @param kind - What the token is.
 * @param text - The text.
 * @returns The line.
 */
function lineOf(parent: OutlineNode | null, kind: TokenKind, text: string): OutlineNode {
  const node = new OutlineNode("line", parent);
  node.pieces.push({ kind, text });
  return node;
}

/**
 * Creates a comment line for each comment.
 *
 * @param parent - The node they are nested in.
 * @param comments - The comments.
 * @returns The lines.
 */
function linesOf(parent: OutlineNode | null, comments: readonly string[]): OutlineNode[] {
  return comments.map((comment) => lineOf(parent, "comment", comment));
}
