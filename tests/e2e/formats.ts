/**
 * Reading the samples independently of the extension, to check what it shows and copies.
 *
 * @packageDocumentation
 */
import type { Page } from "puppeteer-core";
import { isMap, isScalar, isSeq, parseAllDocuments } from "yaml";

/** What an independent parse of a file found: its error, or a canonical description of its content. */
export type Description =
  | {
      /** Tells this result apart from a success: the file is broken. */
      ok: false;
      /** The parser's message. */
      error: string;
      /** The line of the error, or null if the message names none. */
      line: number | null;
    }
  | {
      /** Tells this result apart from a failure: the file could be parsed. */
      ok: true;
      /** How many entries the file has. */
      entries: number;
      /** How deeply its entries nest, where the top level is 1. */
      depth: number;
      /** The name of the last entry, which the search looks for. */
      lastName: string;
      /** The content written in one canonical way, to compare with what Copy gives. */
      canon: string;
    };

/** What a copied path points at, by an independent parse of the file. */
interface PathTarget {
  /** How many entries it matches. */
  count: number;
  /** The name of the first, or null where names are not compared. */
  name: string | null;
}

/** How the test reads one language on its own, to check what the extension shows. */
export interface Format {
  /** What the toolbar calls an entry, in the singular and the plural. */
  readonly noun: readonly [string, string];
  /** Whether the view marks where reading stopped in a broken file. */
  readonly stopsAtError: boolean;
  /** A path that matches nothing. */
  readonly missingPath: string;
  /** Parses a file and describes it. */
  describe(text: string): Promise<Description>;
  /** Finds what a copied path points at. */
  resolvePath(text: string, path: string): Promise<PathTarget>;
}

/**
 * Decodes a file the way the browser does: by its byte order mark, then by the encoding in its declaration.
 *
 * @param bytes - The content of the file.
 * @returns The decoded text.
 */
export function decode(bytes: Buffer): string {
  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf)
    return new TextDecoder("utf-8").decode(bytes.subarray(3));
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes.subarray(2));
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes.subarray(2));
  const head = bytes.subarray(0, 200).toString("latin1");
  const encoding = /^<\?xml[^?]*encoding\s*=\s*["']([^"']+)["']/.exec(head)?.[1];
  return new TextDecoder(encoding ?? "utf-8").decode(bytes);
}

/**
 * Parses XML text and describes it in a form that can be compared. Runs inside a plain page.
 *
 * @param text - The XML text.
 * @returns The parse error, or the counts and a canonical description of the content.
 */
function describeXml(text: string): Description {
  const doc = new DOMParser().parseFromString(text, "application/xml");
  const report =
    doc.getElementsByTagNameNS("http://www.w3.org/1999/xhtml", "parsererror")[0] ?? doc.querySelector("parsererror");
  if (report) {
    const message = (report.querySelector("div") ?? report).textContent.trim();
    const line = /line (\d+) at column (\d+)/.exec(message)?.[1];
    return { ok: false, error: message, line: line ? Number(line) : null };
  }
  let lastName = "";
  let elements = 0;
  let depth = 0;
  const out: string[] = [];
  const collapse = (value: string): string => value.replace(/\s+/g, " ").trim();
  const walk = (node: Node, level: number, preserve: boolean): void => {
    const indent = "  ".repeat(level);
    if (node instanceof Element) {
      elements++;
      lastName = node.nodeName;
      depth = Math.max(depth, level + 1);
      const space = node.getAttribute("xml:space");
      const keep = space === "preserve" ? true : space === "default" ? false : preserve;
      const attributes = Array.from(node.attributes, (a) => `${a.name}=${JSON.stringify(a.value)}`)
        .sort()
        .join(" ");
      out.push(`${indent}<${node.nodeName} ${attributes}>`);
      for (const child of node.childNodes) walk(child, level + 1, keep);
      out.push(`${indent}</${node.nodeName}>`);
    } else if (node instanceof CDATASection) {
      out.push(`${indent}cdata ${JSON.stringify(node.data)}`);
    } else if (node instanceof Text) {
      const value = preserve ? node.data : collapse(node.data);
      const isOnlyChild = node.parentNode?.childNodes.length === 1;
      if (preserve ? /\S/.test(value) || isOnlyChild : value) out.push(`${indent}text ${JSON.stringify(value)}`);
    } else if (node instanceof ProcessingInstruction) {
      out.push(`${indent}pi ${node.target} ${JSON.stringify(collapse(node.data))}`);
    } else if (node instanceof Comment) {
      out.push(`${indent}comment ${JSON.stringify(collapse(node.data))}`);
    }
  };
  for (const child of doc.childNodes) walk(child, 0, false);
  return { ok: true, entries: elements, depth, lastName, canon: out.join("\n") };
}

/**
 * Parses YAML with the `yaml` library and describes it.
 *
 * @remarks
 * Entries are the keys of block maps and the items of block sequences, and a document whose
 * content is a single value. Values in flow style, such as `[a, b]`, stay on their entry's line.
 *
 * @param text - The YAML text.
 * @returns The first error, or the counts and the content of every document as JSON.
 */
function describeYaml(text: string): Description {
  const documents = parseAllDocuments(text, { logLevel: "error" });
  const error = documents.flatMap((document) => document.errors)[0];
  if (error) return { ok: false, error: error.message, line: error.linePos?.[0].line ?? null };
  let entries = 0;
  let depth = 0;
  let lastName = "";
  const visit = (node: unknown, level: number): void => {
    if (isMap(node) && node.flow !== true) {
      for (const pair of node.items) {
        entries++;
        depth = Math.max(depth, level);
        if (isScalar(pair.key)) lastName = String(pair.key.value);
        visit(pair.value, level + 1);
      }
    } else if (isSeq(node) && node.flow !== true) {
      for (const item of node.items) {
        entries++;
        depth = Math.max(depth, level);
        visit(item, level + 1);
      }
    }
  };
  for (const { contents } of documents) {
    if ((isMap(contents) || isSeq(contents)) && contents.flow !== true) visit(contents, 1);
    else if (contents !== null) {
      entries++;
      depth = Math.max(depth, 1);
    }
  }
  const canon = JSON.stringify(documents.map((document) => document.toJS({ maxAliasCount: -1 }) as unknown));
  return { ok: true, entries, depth, lastName, canon };
}

/**
 * Finds what a path from Copy path points at, in each document of a YAML file.
 *
 * @param text - The YAML text.
 * @param path - The path, such as `$.spec.containers[0]`.
 * @returns In how many documents it leads to a value.
 */
function resolveYamlPath(text: string, path: string): PathTarget {
  const count = parseAllDocuments(text, { logLevel: "error" }).filter(
    (document) => follow(document.toJS({ maxAliasCount: -1 }), path) !== undefined,
  ).length;
  return { count, name: null };
}

/**
 * Follows a path from Copy path down a value.
 *
 * @param value - The value of a document.
 * @param path - The path, such as `$.spec.containers[0]` or `$['it\'s']`.
 * @returns The value it leads to, or undefined if it leads nowhere.
 */
function follow(value: unknown, path: string): unknown {
  const steps = Array.from(
    path.slice(1).matchAll(/\.([^.[\]]+)|\[(\d+)\]|\['((?:[^'\\]|\\.)*)'\]/g),
    ([, dotted, index, quoted]) =>
      index === undefined ? (dotted ?? quoted ?? "").replace(/\\(.)/g, "$1") : Number(index),
  );
  let current = value;
  for (const step of steps) {
    current =
      current !== null && typeof current === "object" && step in current
        ? (current as Record<string | number, unknown>)[step]
        : undefined;
  }
  return current;
}

/**
 * Parses JSON with `JSON.parse` and describes it.
 *
 * @remarks
 * Every value is an entry, the one at the top included, at depth 1.
 *
 * @param text - The JSON text.
 * @returns The error, or the counts, the last key and the content.
 */
function describeJson(text: string): Description {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (error) {
    const message = String(error);
    return { ok: false, error: message, line: Number(/line (\d+)/.exec(message)?.[1] ?? "") || null };
  }
  let entries = 0;
  let depth = 0;
  let lastName = "";
  const visit = (node: unknown, level: number): void => {
    entries++;
    depth = Math.max(depth, level);
    if (Array.isArray(node)) {
      for (const item of node) visit(item, level + 1);
    } else if (node !== null && typeof node === "object") {
      for (const [key, item] of Object.entries(node)) {
        lastName = key;
        visit(item, level + 1);
      }
    }
  };
  visit(value, 1);
  return { ok: true, entries, depth, lastName, canon: JSON.stringify(value) };
}

/**
 * Finds what an XPath from Copy XPath points at. Runs inside a plain page.
 *
 * @param text - The XML text.
 * @param xpath - The XPath, with names as written in the file.
 * @returns How many elements it matches and the name of the first.
 */
function resolveXPath(text: string, xpath: string): { count: number; name: string | null } {
  const doc = new DOMParser().parseFromString(text, "application/xml");
  // Steps use the names as written (with prefixes), so they are matched by name() instead of by namespace.
  const query = xpath.replace(
    /\/([^/[\]]+)(\[\d+\])?/g,
    (_, name: string, position: string | undefined) => `/*[name()='${name}']${position ?? ""}`,
  );
  const found = doc.evaluate(query, doc, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
  return { count: found.snapshotLength, name: found.snapshotItem(0)?.nodeName ?? null };
}

/**
 * Describes where two texts first differ.
 *
 * @param expected - The expected text.
 * @param actual - The actual text.
 * @returns The line number and both versions of that line, or an empty string if the texts are equal.
 */
export function firstDifference(expected: string, actual: string): string {
  const a = expected.split("\n");
  const b = actual.split("\n");
  const index = a.findIndex((line, i) => line !== b[i]);
  const at = index >= 0 ? index : a.length < b.length ? a.length : -1;
  return at < 0 ? "" : `line ${at + 1}:\n      expected ${a[at]}\n      got      ${b[at]}`;
}

/**
 * Makes the independent readers of each language, by file extension.
 *
 * @param reference - A plain page, where XML is parsed by the browser's own parser.
 * @returns The reader of each language.
 */
export function createFormats(reference: Page): Readonly<Record<string, Format>> {
  const xml: Format = {
    noun: ["element", "elements"],
    stopsAtError: true,
    missingPath: "/no-such-element",
    describe: (text) => reference.evaluate(describeXml, text),
    resolvePath: (text, xpath) => reference.evaluate(resolveXPath, text, xpath),
  };
  const yaml: Format = {
    noun: ["entry", "entries"],
    stopsAtError: false,
    missingPath: "$.no_such_entry",
    describe: (text) => Promise.resolve(describeYaml(text)),
    resolvePath: (text, yamlPath) => Promise.resolve(resolveYamlPath(text, yamlPath)),
  };
  const json: Format = {
    noun: ["value", "values"],
    stopsAtError: true,
    missingPath: "$.no_such_value",
    describe: (text) => Promise.resolve(describeJson(text)),
    resolvePath: (text, jsonPath) =>
      Promise.resolve({ count: follow(JSON.parse(text), jsonPath) === undefined ? 0 : 1, name: null }),
  };
  return { xml, yaml, yml: yaml, json };
}
