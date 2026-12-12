import { stringify } from "yaml";

/** What `JSON.parse` tells a reviver about a value. Edge and Chrome pass it since version 114. */
interface ReviverContext {
  /** The value as written, for strings, numbers, booleans and null. */
  readonly source?: string;
}

/** `JSON.rawJSON`, which Edge and Chrome have since version 114 but TypeScript does not list yet. */
interface JsonWithRawJson {
  /** Returns a value that `JSON.stringify` writes as the given text, such as a number with all its digits. */
  readonly rawJSON: (text: string) => unknown;
}

/** The byte order mark some editors write at the start of a file. */
const BYTE_ORDER_MARK = 0xfeff;
/** An integer as written in JSON. */
const INTEGER = /^-?\d+$/;

/**
 * Reads JSON into data, keeping integers too large for a JavaScript number exact.
 *
 * @param text - The JSON.
 * @returns The data. Large integers are a `bigint`.
 * @throws SyntaxError if the text is not valid JSON.
 */
export function parseJson(text: string): unknown {
  const reviver = (_key: string, value: unknown, context?: ReviverContext): unknown => {
    const source = context?.source;
    const isLarge = typeof value === "number" && !Number.isSafeInteger(value) && source && INTEGER.test(source);
    return isLarge ? BigInt(source) : value;
  };
  const json = text.charCodeAt(0) === BYTE_ORDER_MARK ? text.slice(1) : text;
  return JSON.parse(json, reviver);
}

/**
 * Writes data as JSON.
 *
 * @param data - The data. A `bigint` is written as the integer it is.
 * @param indent - The indentation per level.
 * @returns The JSON, ending with a line break.
 */
export function toJson(data: unknown, indent: string): string {
  const { rawJSON } = JSON as unknown as JsonWithRawJson;
  const replacer = (_key: string, value: unknown): unknown =>
    typeof value === "bigint" ? rawJSON(value.toString()) : value;
  return `${JSON.stringify(data, replacer, indent)}\n`;
}

/**
 * Writes data as YAML, in block style and without folding long strings.
 *
 * @param data - The data.
 * @param indent - The indentation per level. YAML only indents with spaces, so a tab becomes two.
 * @returns The YAML, ending with a line break.
 */
export function toYaml(data: unknown, indent: string): string {
  return stringify(data, { indent: /^ +$/.test(indent) ? indent.length : 2, lineWidth: 0 });
}
