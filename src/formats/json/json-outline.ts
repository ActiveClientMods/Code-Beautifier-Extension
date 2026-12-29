import { m } from "../../paraglide/messages";
import { type ParseError, positionAt } from "../core/language";
import { type LinePiece, OutlineNode } from "../core/outline-node";
import type { TokenKind } from "../core/token-sink";

/** The outline of a JSON file, and what reading it found. */
export interface JsonOutline {
  /** The top-level nodes: the value that holds the file, or nothing for an empty file. */
  readonly nodes: OutlineNode[];
  /** How many values there are, the one at the top included. */
  readonly entries: number;
  /** How deep they nest. The value at the top is at depth 1. */
  readonly depth: number;
  /** The first error, or null. Reading stops there. */
  readonly error: ParseError | null;
}

/** A string on one line, with the escapes JSON allows. Other control characters are checked apart. */
const STRING = /"[^"\\\n]*(?:\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4})[^"\\\n]*)*"/y;
/** The byte order mark some editors write at the start of a file. */
const BYTE_ORDER_MARK = 0xfeff;
const NUMBER = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;
const KEYWORD = /(?:true|false|null)(?![\w$])/y;
const SPACE = /[ \t\n\r]*/y;
/** The first character of a value. An item is only added to an array once one starts. */
const VALUE_START = /^[{["\-\dtfn]$/;

/** Thrown where the text stops being JSON. */
class JsonSyntaxError extends Error {
  readonly offset: number;

  /**
   * Creates the error.
   *
   * @param message - What was expected.
   * @param offset - Where, counted in characters from 0.
   */
  constructor(message: string, offset: number) {
    super(message);
    this.offset = offset;
  }
}

/**
 * Reads JSON into an outline: every value is an entry, and objects and arrays with values in
 * them are blocks that end with their closing bracket.
 *
 * @remarks
 * Strings and numbers keep their spelling, so `1.50`, `1e3` and escapes in strings are shown
 * and copied as written. Each value's line is built while it is read, so at an error
 * everything read so far is kept, and the brackets that are still open are closed.
 *
 * @param text - The text of the file.
 * @returns The outline, its counts and the first error.
 */
export function buildOutline(text: string): JsonOutline {
  return new JsonReader(text.charCodeAt(0) === BYTE_ORDER_MARK ? text.slice(1) : text).read();
}

/**
 * Tells whether a string holds a control character, which JSON only allows escaped.
 *
 * @param text - The string as written.
 * @returns Whether it holds one.
 */
function hasControlCharacter(text: string): boolean {
  for (let i = 0; i < text.length; i++) if (text.charCodeAt(i) < 0x20) return true;
  return false;
}

/** Reads one file, keeping track of where it is and what it has built. */
class JsonReader {
  readonly #text: string;
  readonly #nodes: OutlineNode[] = [];
  #offset = 0;
  #entries = 0;
  #depth = 0;

  /**
   * Creates a reader.
   *
   * @param text - The text to read.
   */
  constructor(text: string) {
    this.#text = text;
  }

  /**
   * Reads the file.
   *
   * @returns The outline.
   * @throws Anything other than a {@link JsonSyntaxError}, which would be a bug.
   */
  read(): JsonOutline {
    let error: ParseError | null = null;
    try {
      this.#skipSpace();
      if (this.#offset < this.#text.length) {
        if (!VALUE_START.test(this.#text.charAt(this.#offset))) throw this.#unexpected(m.jsonWhereValue());
        this.#value(null, null, null, 1);
      }
      this.#skipSpace();
      if (this.#offset < this.#text.length) throw this.#unexpected(m.jsonAfterValue());
    } catch (thrown) {
      if (!(thrown instanceof JsonSyntaxError)) throw thrown;
      error = { message: thrown.message, position: positionAt(this.#text, thrown.offset) };
    }
    return { nodes: this.#nodes, entries: this.#entries, depth: this.#depth, error };
  }

  /**
   * Reads a value into a new entry.
   *
   * @param parent - The object or array it is in, or null at the top.
   * @param key - Its key or index, or null at the top.
   * @param keyText - Its key as written, with quotes, or null in an array and at the top.
   * @param depth - How deep it is.
   * @returns The entry.
   * @throws {@link JsonSyntaxError} where the text stops being JSON.
   */
  #value(parent: OutlineNode | null, key: string | number | null, keyText: string | null, depth: number): OutlineNode {
    const node = new OutlineNode("entry", parent);
    node.key = key;
    (parent?.children ?? this.#nodes).push(node);
    this.#entries++;
    this.#depth = Math.max(this.#depth, depth);
    if (keyText !== null) node.pieces.push(piece("key", keyText), piece("punctuation", ":"), piece("plain", " "));
    const char = this.#text.charAt(this.#offset);
    if (char === "{" || char === "[") {
      this.#container(node, char, depth);
      return node;
    }
    const scalar = this.#string("value") ?? this.#match(NUMBER, "number") ?? this.#match(KEYWORD, "keyword");
    if (!scalar) throw this.#unexpected(m.jsonWhereValue());
    node.pieces.push(scalar);
    node.value = scalar.text;
    return node;
  }

  /**
   * Reads the values of an object or an array into the entry that holds it.
   *
   * @param node - The entry.
   * @param open - `{` or `[`.
   * @param depth - How deep the entry is.
   * @throws {@link JsonSyntaxError} where the text stops being JSON.
   */
  #container(node: OutlineNode, open: "{" | "[", depth: number): void {
    const close = open === "{" ? "}" : "]";
    this.#offset++;
    node.pieces.push(piece("punctuation", open));
    this.#skipSpace();
    if (this.#text.charAt(this.#offset) === close) {
      this.#offset++;
      node.pieces.push(piece("punctuation", close));
      return;
    }
    node.closingPieces = [piece("punctuation", close)];
    for (let index = 0; ; index++) {
      let child: OutlineNode;
      if (open === "{") {
        const keyText = this.#string("key")?.text;
        if (keyText === undefined) throw this.#unexpected(m.jsonWhereKey());
        this.#skipSpace();
        if (this.#text.charAt(this.#offset) !== ":") throw this.#unexpected(m.jsonWhereColon());
        this.#offset++;
        this.#skipSpace();
        child = this.#value(node, JSON.parse(keyText) as string, keyText, depth + 1);
      } else {
        if (!VALUE_START.test(this.#text.charAt(this.#offset))) throw this.#unexpected(m.jsonWhereValue());
        child = this.#value(node, index, null, depth + 1);
      }
      this.#skipSpace();
      const next = this.#text.charAt(this.#offset);
      if (next === close) {
        this.#offset++;
        return;
      }
      if (next !== ",") throw this.#unexpected(m.jsonWhereSeparator({ close }));
      this.#offset++;
      (child.closingPieces ?? child.pieces).push(piece("punctuation", ","));
      this.#skipSpace();
    }
  }

  /**
   * Reads a token if the text continues with one.
   *
   * @param pattern - A sticky pattern for the token.
   * @param kind - What the token is.
   * @returns The token, or null if the text continues with something else.
   */
  #match(pattern: RegExp, kind: TokenKind): { kind: TokenKind; text: string } | null {
    pattern.lastIndex = this.#offset;
    const match = pattern.exec(this.#text);
    if (!match) return null;
    this.#offset = pattern.lastIndex;
    return piece(kind, match[0]);
  }

  /**
   * Reads a string if the text continues with one.
   *
   * @param kind - What the string is: a key or a value.
   * @returns The token, or null if the text does not continue with `"`.
   * @throws {@link JsonSyntaxError} if the string is not closed on its line or holds a
   *   control character.
   */
  #string(kind: "key" | "value"): { kind: TokenKind; text: string } | null {
    if (this.#text.charAt(this.#offset) !== '"') return null;
    const start = this.#offset;
    const token = this.#match(STRING, kind);
    if (!token || hasControlCharacter(token.text)) {
      throw new JsonSyntaxError(m.jsonStringNotClosed(), start);
    }
    return token;
  }

  /** Moves past spaces, tabs and line breaks. */
  #skipSpace(): void {
    SPACE.lastIndex = this.#offset;
    SPACE.exec(this.#text);
    this.#offset = SPACE.lastIndex;
  }

  /**
   * Returns an error for the character at the current place.
   *
   * @param where - Where it is, such as `where a value should be`.
   * @returns The error.
   */
  #unexpected(where: string): JsonSyntaxError {
    const char = this.#text.charAt(this.#offset);
    const found = char ? m.jsonUnexpectedCharacter({ character: JSON.stringify(char) }) : m.jsonUnexpectedEnd();
    return new JsonSyntaxError(m.jsonUnexpected({ found, where }), this.#offset);
  }
}

/**
 * Creates a piece of a line.
 *
 * @param kind - What the text is.
 * @param text - The text.
 * @returns The piece.
 */
function piece(kind: TokenKind, text: string): { kind: TokenKind; text: string } & LinePiece {
  return { kind, text };
}
