import type { CST } from "yaml";
import type { Comments, LineBuilder } from "./yaml-line";
import { isFlowScalar, reflow, scalarKind } from "./yaml-tokens";

/**
 * Writes the indicators, properties and comments around the parts of a block entry.
 *
 * @param tokens - The tokens.
 * @param line - The line they go on.
 * @param comments - Where comments go.
 * @param isExplicitKey - Whether the `:` starts a line of its own, after a `?` key.
 */
export function writeSourceTokens(
  tokens: readonly CST.SourceToken[],
  line: LineBuilder,
  comments: Comments,
  isExplicitKey = false,
): void {
  for (const token of tokens) {
    switch (token.type) {
      case "comment":
        line.comment(token.source, comments);
        break;
      case "newline":
        line.newline();
        break;
      case "anchor":
        line.word("anchor", token.source);
        break;
      case "tag":
        line.word("typeTag", token.source);
        break;
      case "seq-item-ind":
        line.dash();
        break;
      case "explicit-key-ind":
      case "doc-start":
        line.word("punctuation", token.source);
        break;
      case "map-value-ind":
        writeColon(line, isExplicitKey);
        break;
      default:
        break;
    }
  }
}

/**
 * Writes the `:` between a key and its value.
 *
 * @param line - The line it goes on.
 * @param isExplicitKey - Whether it starts a line of its own, after a `?` key.
 */
function writeColon(line: LineBuilder, isExplicitKey: boolean): void {
  if (isExplicitKey) {
    line.lineBreak("same");
    line.word("punctuation", ":");
  } else {
    line.glue("punctuation", ":");
  }
}

/**
 * Writes a flow collection, such as `[a, b]` or `{x: 1}`, on one line.
 *
 * @param collection - Its token.
 * @param line - The line it goes on.
 * @param comments - Where comments go.
 */
export function writeFlow(collection: CST.FlowCollection, line: LineBuilder, comments: Comments): void {
  line.open("punctuation", collection.start.source);
  for (const item of collection.items) {
    writeFlowTokens(item.start, line);
    if (item.key) writeFlowNode(item.key, "key", line, comments);
    if (item.sep) writeFlowTokens(item.sep, line);
    if (item.value) writeFlowNode(item.value, "value", line, comments);
  }
  for (const token of collection.end) {
    if (token.type === "flow-map-end" || token.type === "flow-seq-end") line.glue("punctuation", token.source);
    else if (token.type === "comment") line.comment(token.source, comments);
  }
}

/**
 * Writes a key or value inside a flow collection.
 *
 * @param token - Its token.
 * @param role - Whether it is a key or a value.
 * @param line - The line it goes on.
 * @param comments - Where comments go.
 */
function writeFlowNode(token: CST.Token, role: "key" | "value", line: LineBuilder, comments: Comments): void {
  if (token.type === "flow-collection") {
    writeFlow(token, line, comments);
  } else if (isFlowScalar(token)) {
    const kind = role === "key" && token.type !== "alias" ? "key" : scalarKind(token);
    line.word(kind, reflow(token.source), "deeper");
    writeFlowTokens(token.end ?? [], line);
  }
}

/**
 * Writes the punctuation, properties and comments between the parts of a flow collection.
 *
 * @remarks
 * A comment ends its line, so the collection goes on on the next one.
 *
 * @param tokens - The tokens.
 * @param line - The line they go on.
 */
function writeFlowTokens(tokens: readonly CST.SourceToken[], line: LineBuilder): void {
  for (const token of tokens) {
    switch (token.type) {
      case "comma":
      case "map-value-ind":
        line.glue("punctuation", token.source);
        break;
      case "explicit-key-ind":
        line.word("punctuation", token.source);
        break;
      case "anchor":
        line.word("anchor", token.source);
        break;
      case "tag":
        line.word("typeTag", token.source);
        break;
      case "comment":
        line.word("comment", token.source);
        line.lineBreak("deeper");
        break;
      default:
        break;
    }
  }
}
