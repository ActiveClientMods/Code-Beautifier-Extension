/**
 * The values a PDF is written with, and how they are read from its text.
 *
 * @packageDocumentation
 */

/** A name, such as `/Catalog`. */
export class PdfName {
  /** The name, without its slash. */
  readonly text: string;

  /**
   * Creates a name.
   *
   * @param text - The name, without its slash.
   */
  constructor(text: string) {
    this.text = text;
  }
}

/** A string, as its bytes, because its encoding depends on where it stands. */
export class PdfString {
  /** Its bytes. */
  readonly bytes: Uint8Array;

  /**
   * Creates a string.
   *
   * @param bytes - Its bytes.
   */
  constructor(bytes: Uint8Array) {
    this.bytes = bytes;
  }
}

/** A reference to an object, such as `12 0 R`. */
export class PdfReference {
  /** The number of the object. */
  readonly id: number;

  /**
   * Creates a reference.
   *
   * @param id - The number of the object.
   */
  constructor(id: number) {
    this.id = id;
  }
}

/** A dictionary: values by their names, without slashes. */
export type PdfDictionary = ReadonlyMap<string, PdfValue>;

/** Any value. */
export type PdfValue =
  null | boolean | number | PdfName | PdfString | PdfReference | PdfDictionary | readonly PdfValue[];

/** What a parser throws at a value that is not well-formed. The scan then goes on after it. */
export class PdfSyntaxError extends Error {}

/** White space and comments, which may stand between any two values. */
const GAP = /(?:[\0\t\n\f\r ]|%[^\n\r]*)*/y;
const NUMBER = /[+-]?(?:\d+\.?\d*|\.\d+)/y;
const REFERENCE = /(\d{1,10})[\0\t\n\f\r ]+\d{1,5}[\0\t\n\f\r ]+R(?![^\0\t\n\f\r ()<>[\]{}/%])/y;
const NAME = /\/([^\0\t\n\f\r ()<>[\]{}/%]*)/y;
const KEYWORD = /true|false|null/y;
const HEX_STRING = /<([\da-fA-F\0\t\n\f\r ]*)>/y;
/** What the letter after a backslash in a string stands for. */
const ESCAPES: Readonly<Record<string, string>> = { n: "\n", r: "\r", t: "\t", b: "\b", f: "\f" };
/** How deep values may be nested. More is not a real file. */
const MAX_DEPTH = 100;

/** Reads values from text that has one character per byte, so positions in it are positions in the file. */
export class PdfParser {
  /** Where the next value starts. */
  position: number;
  readonly #text: string;
  #depth = 0;

  /**
   * Starts reading at a position.
   *
   * @param text - The text.
   * @param position - The position.
   */
  constructor(text: string, position: number) {
    this.#text = text;
    this.position = position;
  }

  /**
   * Reads the next value.
   *
   * @returns The value.
   * @throws When there is none.
   */
  value(): PdfValue {
    this.skipGap();
    const char = this.#text[this.position];
    if (char === "(") return this.#literalString();
    if (char === "/") return new PdfName(decodeName(this.#match(NAME)?.[1] ?? ""));
    if (char === "[") return this.#nested(() => this.#array());
    if (this.#text.startsWith("<<", this.position)) return this.#nested(() => this.#dictionary());
    if (char === "<") return this.#hexString();
    const reference = this.#match(REFERENCE);
    if (reference) return new PdfReference(Number(reference[1]));
    const number = this.#match(NUMBER);
    if (number) return Number(number[0]);
    const keyword = this.#match(KEYWORD)?.[0];
    if (keyword === undefined) throw new PdfSyntaxError(`No value at ${String(this.position)}`);
    return keyword === "null" ? null : keyword === "true";
  }

  /** Skips white space and comments. */
  skipGap(): void {
    this.#match(GAP);
  }

  /**
   * Skips a text if it comes next.
   *
   * @param text - The text.
   * @returns Whether it did.
   */
  skip(text: string): boolean {
    const isNext = this.#text.startsWith(text, this.position);
    if (isNext) this.position += text.length;
    return isNext;
  }

  /**
   * Reads a value that holds others.
   *
   * @param read - Reads it.
   * @returns The value.
   * @throws When values are nested too deeply.
   */
  #nested(read: () => PdfValue): PdfValue {
    if (++this.#depth > MAX_DEPTH) throw new PdfSyntaxError("Nested too deeply");
    const value = read();
    this.#depth--;
    return value;
  }

  /**
   * Reads an array.
   *
   * @returns Its values.
   */
  #array(): PdfValue[] {
    this.position++;
    const values: PdfValue[] = [];
    for (;;) {
      this.skipGap();
      if (this.skip("]")) return values;
      values.push(this.value());
    }
  }

  /**
   * Reads a dictionary.
   *
   * @returns The dictionary.
   * @throws When a key is not a name.
   */
  #dictionary(): PdfDictionary {
    this.position += 2;
    const entries = new Map<string, PdfValue>();
    for (;;) {
      this.skipGap();
      if (this.skip(">>")) return entries;
      const key = this.value();
      if (!(key instanceof PdfName)) throw new PdfSyntaxError("A key is not a name");
      entries.set(key.text, this.value());
    }
  }

  /**
   * Reads a string in parentheses, which may hold balanced parentheses and escapes.
   *
   * @returns The string.
   * @throws When it doesn't end.
   */
  #literalString(): PdfString {
    let text = "";
    let depth = 0;
    for (let i = this.position; i < this.#text.length; i++) {
      const char = this.#text.charAt(i);
      if (char === "\\") {
        const octal = /^[0-7]{1,3}/.exec(this.#text.slice(i + 1, i + 4))?.[0];
        const next = this.#text.charAt(i + 1);
        const isLineBreak = next === "\n" || next === "\r";
        if (octal) text += String.fromCharCode(parseInt(octal, 8) & 0xff);
        else if (!isLineBreak) text += ESCAPES[next] ?? next;
        i += octal ? octal.length : this.#text.startsWith("\r\n", i + 1) ? 2 : 1;
        continue;
      }
      if (char === "(" && depth++ === 0) continue;
      if (char === ")" && --depth === 0) {
        this.position = i + 1;
        return new PdfString(Uint8Array.from(text, (each) => each.charCodeAt(0)));
      }
      text += char;
    }
    this.position = this.#text.length;
    throw new PdfSyntaxError("A string doesn't end");
  }

  /**
   * Reads a string of hexadecimal digits.
   *
   * @returns The string.
   * @throws When it has other characters.
   */
  #hexString(): PdfString {
    const digits = this.#match(HEX_STRING)?.[1]?.replace(/[^\da-fA-F]/g, "");
    if (digits === undefined) throw new PdfSyntaxError("Not a hexadecimal string");
    const pairs = digits.match(/..?/g) ?? [];
    return new PdfString(Uint8Array.from(pairs, (pair) => parseInt(pair.padEnd(2, "0"), 16)));
  }

  /**
   * Reads what a pattern matches at the position.
   *
   * @param pattern - A sticky pattern.
   * @returns The match, or null if it doesn't match here.
   */
  #match(pattern: RegExp): RegExpExecArray | null {
    pattern.lastIndex = this.position;
    const match = pattern.exec(this.#text);
    if (match) this.position = pattern.lastIndex;
    return match;
  }
}

/**
 * Turns bytes into text with one character per byte.
 *
 * @remarks
 * `TextDecoder` reads `latin1` as Windows-1252, which gives 27 bytes other characters, so
 * strings would lose their bytes.
 *
 * @param bytes - The bytes.
 * @returns The text.
 */
export function binaryText(bytes: Uint8Array): string {
  const CHUNK = 0x8000;
  let text = "";
  for (let i = 0; i < bytes.length; i += CHUNK) text += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  return text;
}

/**
 * Turns the escapes in a name into the characters they stand for, such as `#20` into a space.
 *
 * @param name - The name as written.
 * @returns The name.
 */
function decodeName(name: string): string {
  return name.replace(/#([\da-fA-F]{2})/g, (_, code: string) => String.fromCharCode(parseInt(code, 16)));
}
