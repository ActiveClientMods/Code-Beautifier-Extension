import type { PathStep, PathSyntax } from "./syntax";
import { OutlineNode } from "./outline-node";

/** A key that a path can write after a dot. Others go in brackets and quotes. */
const PLAIN_KEY = /^[A-Za-z_][A-Za-z0-9_]*$/;
/** A key after a dot, as in `.spec`. */
const DOTTED_KEY = /^[^.[\]'"\s]+/;
/** A quoted key in brackets, as in `['app.kubernetes.io/name']`. */
const QUOTED_KEY = /^(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")$/;
/** A filter: `@`, an optional relative path, and an optional comparison with a value. */
const FILTER = /^@((?:\.[^.[\]'"\s=!<>()]+|\[[^\]]*\])*)\s*(?:(==|!=|<=|>=|<|>)\s*(.+?))?\s*$/;
/** A scalar that a filter compares as a number. */
const NUMBER = /^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?$/i;

/** What one step of a path selects among the entries under each entry it starts from. */
type Selector =
  /** The entry with a key, or the item at an index. Negative indexes count from the end. */
  | {
      /** Tells this selector apart from the others: it selects by key or index. */
      readonly kind: "key";
      /** The key, or the index of the item. */
      readonly key: string | number;
    }
  /** Every entry: `*` or `[*]`. */
  | {
      /** Tells this selector apart from the others: it selects every entry. */
      readonly kind: "any";
    }
  /** The entries a filter accepts: `[?(@.name == 'web')]`. */
  | {
      /** Tells this selector apart from the others: it selects what a filter accepts. */
      readonly kind: "filter";
      /** Tells whether the filter accepts an entry. */
      readonly accepts: (node: OutlineNode) => boolean;
    };

/** One step of a path. */
interface Step {
  /** What it selects under each entry it starts from. */
  readonly selector: Selector;
  /** Whether the step starts with `..`, so it selects at any depth below. */
  readonly deep: boolean;
}

/** A value a filter compares with. */
interface Literal {
  /** The value without its quotes. */
  readonly text: string;
  /** Whether it is compared as a number. */
  readonly isNumber: boolean;
  /** Whether it is `true`, `false` or `null`, which YAML also writes in other cases. */
  readonly isKeyword: boolean;
}

/**
 * JSONPath, such as `$.spec.containers[0].image` or `$..containers[?(@.name == 'web')]`.
 *
 * @remarks
 * Besides keys and indexes, a path can hold `*` for every entry, `..` for any depth and
 * filters that test the entries under each entry. A filter compares a scalar with a quoted
 * string, a number, `true`, `false` or `null`, or only asks that a key is there:
 * `[?(@.ports)]`. In a file with several documents, a path is looked up in each document.
 * A top-level entry without a key, such as the object that holds a whole JSON file, is the
 * value `$` stands for, so paths start inside it.
 */
export class JsonPaths implements PathSyntax<OutlineNode> {
  readonly kind = "path";
  readonly example = "$.spec.containers[0].image";
  readonly queryExample = "$..containers[?(@.name == 'web')]";
  readonly #nodes: readonly OutlineNode[];

  /**
   * Creates the paths of one file.
   *
   * @param nodes - The top-level nodes.
   */
  constructor(nodes: readonly OutlineNode[]) {
    this.#nodes = nodes;
  }

  /**
   * Returns the step of an entry: its key or its index, and for a list item whose first key is
   * on its line, that key and value as the label.
   *
   * @param node - An entry or a document.
   * @returns The step, such as `containers` or `[0]`.
   */
  stepOf(node: OutlineNode): PathStep {
    if (node.kind === "document") return { text: "---", label: `document ${String(node.key)}` };
    const label = node.mergedKey === null ? "" : `${node.mergedKey}: ${node.value ?? ""}`;
    if (typeof node.key === "number") return { text: `[${String(node.key)}]`, label };
    return { text: node.key ?? "$", label };
  }

  /**
   * Returns the path of an entry within its document.
   *
   * @param node - An entry.
   * @returns The path, such as `$.metadata.labels['app.kubernetes.io/name']`.
   */
  pathOf(node: OutlineNode): string {
    const steps: string[] = [];
    for (let current: OutlineNode | null = node; current; current = current.parent) {
      const { key } = current;
      if (current.kind !== "entry" || key === null) continue;
      if (typeof key === "number") steps.unshift(`[${String(key)}]`);
      else if (PLAIN_KEY.test(key)) steps.unshift(`.${key}`);
      else steps.unshift(`['${key.replace(/[\\']/g, "\\$&")}']`);
    }
    return "$" + steps.join("");
  }

  /**
   * Tells whether text is a path: `$` alone or followed by `.` or `[`.
   *
   * @param text - Text in the search box.
   * @returns Whether it is a path.
   */
  isPath(text: string): boolean {
    return /^\s*\$(?:$|\s*$|[.[])/.test(text);
  }

  /**
   * Finds the entries a path selects, in every document.
   *
   * @param path - The path.
   * @returns The entries in the order of the file, or null if the path cannot be read.
   */
  findAll(path: string): readonly OutlineNode[] | null {
    const steps = parsePath(path.trim());
    if (!steps) return null;
    const documents = this.#nodes.filter((node) => node.kind === "document");
    const rootValue = this.#nodes.find((node) => node.kind === "entry" && node.key === null);
    if (steps.length === 0) {
      const first = rootValue ?? this.#nodes.find((node) => node.kind === "entry");
      return documents.length > 0 ? documents : first ? [first] : [];
    }
    let contexts: readonly OutlineNode[] = documents.length > 0 ? documents : [rootValue ?? rootOf(this.#nodes)];
    for (const step of steps) {
      const from = step.deep ? contexts.flatMap(selfAndBelow) : contexts;
      contexts = from.flatMap((context) => select(step.selector, context));
    }
    const found = new Set(contexts);
    return this.#nodes.flatMap(selfAndBelow).filter((node) => found.has(node));
  }
}

/**
 * Returns a node that holds the top-level nodes of a file with one document, so a path
 * starts from it the way it starts from a document.
 *
 * @param nodes - The top-level nodes.
 * @returns A node that is not part of the file.
 */
function rootOf(nodes: readonly OutlineNode[]): OutlineNode {
  const root = new OutlineNode("document", null);
  root.children.push(...nodes);
  return root;
}

/**
 * Returns a node and every entry and document nested under it, in the order of the file.
 *
 * @param node - The node.
 * @returns The node first, then the ones under it.
 */
function selfAndBelow(node: OutlineNode): OutlineNode[] {
  return [node, ...entriesUnder(node).flatMap(selfAndBelow)];
}

/**
 * Returns the entries directly under a node, without comments and markers.
 *
 * @param node - The node.
 * @returns The entries.
 */
function entriesUnder(node: OutlineNode): OutlineNode[] {
  return node.children.filter((child) => child.kind !== "line");
}

/**
 * Selects entries under one node.
 *
 * @param selector - What to select.
 * @param node - The node the step starts from.
 * @returns The selected entries.
 */
function select(selector: Selector, node: OutlineNode): OutlineNode[] {
  if (selector.kind === "any") return entriesUnder(node);
  if (selector.kind === "filter") return entriesUnder(node).filter(selector.accepts);
  const { key } = selector;
  // A key written on its list item's line leads to the item.
  if (node.mergedKey !== null && node.mergedKey === key) return [node];
  const entries = entriesUnder(node);
  if (typeof key === "number" && key < 0) {
    const items = entries.filter((entry) => typeof entry.key === "number");
    const item = items[items.length + key];
    return item ? [item] : [];
  }
  return entries.filter((entry) => entry.key === key);
}

/**
 * Splits a path into its steps.
 *
 * @param path - The path, starting with `$`.
 * @returns The steps, or null if the path cannot be read.
 */
function parsePath(path: string): Step[] | null {
  if (!path.startsWith("$")) return null;
  const steps: Step[] = [];
  let rest = path.slice(1).trim();
  while (rest) {
    const deep = rest.startsWith("..");
    const dotted = !deep && rest.startsWith(".");
    rest = rest.slice(deep ? 2 : dotted ? 1 : 0);
    let selector: Selector | null;
    if (rest.startsWith("[") && !dotted) {
      const end = closingBracket(rest);
      if (end < 0) return null;
      selector = bracketSelector(rest.slice(1, end).trim());
      rest = rest.slice(end + 1);
    } else if (deep || dotted) {
      const key = DOTTED_KEY.exec(rest)?.[0];
      if (!key) return null;
      selector = key === "*" ? { kind: "any" } : { kind: "key", key };
      rest = rest.slice(key.length);
    } else {
      return null;
    }
    if (!selector) return null;
    steps.push({ selector, deep });
    rest = rest.trimStart();
  }
  return steps;
}

/**
 * Finds the bracket that closes the one a text starts with, skipping brackets in quotes and
 * nested brackets.
 *
 * @param text - Text starting with `[`.
 * @returns The index of the closing bracket, or -1 if there is none.
 */
function closingBracket(text: string): number {
  let depth = 0;
  let quote = "";
  for (let i = 0; i < text.length; i++) {
    const char = text.charAt(i);
    if (quote) {
      if (char === "\\") i++;
      else if (char === quote) quote = "";
    } else if (char === "'" || char === '"') quote = char;
    else if (char === "[") depth++;
    else if (char === "]" && --depth === 0) return i;
  }
  return -1;
}

/**
 * Reads what is in brackets: an index, `*`, a quoted key or a filter.
 *
 * @param content - The text between the brackets.
 * @returns What it selects, or null if it cannot be read.
 */
function bracketSelector(content: string): Selector | null {
  if (/^-?\d+$/.test(content)) return { kind: "key", key: Number(content) };
  if (content === "*") return { kind: "any" };
  const quoted = QUOTED_KEY.exec(content);
  if (quoted) return { kind: "key", key: (quoted[1] ?? quoted[2] ?? "").replace(/\\(.)/g, "$1") };
  if (!content.startsWith("?")) return null;
  let expression = content.slice(1).trim();
  if (expression.startsWith("(") && expression.endsWith(")")) expression = expression.slice(1, -1).trim();
  return filterSelector(expression);
}

/**
 * Reads a filter, such as `@.name == 'web'`, `@.replicas > 1` or `@.ports`.
 *
 * @param expression - The filter without `?` and its parentheses.
 * @returns The selector, or null if the filter cannot be read.
 */
function filterSelector(expression: string): Selector | null {
  const match = FILTER.exec(expression);
  if (!match) return null;
  const [, relative = "", operator, value] = match;
  const steps = parsePath("$" + relative);
  const keys = steps?.map(({ selector, deep }) => (selector.kind === "key" && !deep ? selector.key : null));
  if (!keys || keys.some((key) => key === null)) return null;
  const literal = value === undefined ? null : literalOf(value);
  if (value !== undefined && !literal) return null;
  const accepts = (node: OutlineNode): boolean => {
    const scalar = follow(node, keys as (string | number)[]);
    if (scalar === undefined) return false;
    if (!operator || !literal) return true;
    return compare(scalar, operator, literal);
  };
  return { kind: "filter", accepts };
}

/**
 * Reads the value a filter compares with.
 *
 * @param text - A quoted string, a number, `true`, `false` or `null`.
 * @returns The value, or null if it is none of these.
 */
function literalOf(text: string): Literal | null {
  const quoted = QUOTED_KEY.exec(text);
  if (quoted)
    return { text: (quoted[1] ?? quoted[2] ?? "").replace(/\\(.)/g, "$1"), isNumber: false, isKeyword: false };
  if (NUMBER.test(text)) return { text, isNumber: true, isKeyword: false };
  if (["true", "false", "null"].includes(text)) return { text, isNumber: false, isKeyword: true };
  return null;
}

/**
 * Follows the keys of a filter's relative path down from an entry.
 *
 * @param node - The entry the filter tests.
 * @param keys - The keys and indexes after `@`.
 * @returns The scalar the path leads to, null if it leads to a map, a list or a block scalar,
 *   or undefined if it leads nowhere.
 */
function follow(node: OutlineNode, keys: readonly (string | number)[]): string | null | undefined {
  let current = node;
  let scalar = node.mergedKey === null ? node.value : null;
  let isMerged = false;
  for (const key of keys) {
    if (isMerged) return undefined;
    if (current.mergedKey !== null && current.mergedKey === key) {
      isMerged = true;
      scalar = current.value;
      continue;
    }
    const next = select({ kind: "key", key }, current)[0];
    if (!next) return undefined;
    current = next;
    scalar = next.mergedKey === null ? next.value : null;
  }
  return scalar;
}

/**
 * Compares a scalar, as written in the file, with a value.
 *
 * @param scalar - The scalar, or null for a map, a list or a block scalar.
 * @param operator - `==`, `!=`, `<`, `<=`, `>` or `>=`.
 * @param literal - The value.
 * @returns Whether the comparison holds.
 */
function compare(scalar: string | null, operator: string, literal: Literal): boolean {
  if (scalar === null) return operator === "!=";
  const text = unquote(scalar);
  if (literal.isNumber) {
    return NUMBER.test(text) ? holds(Number(text), operator, Number(literal.text)) : operator === "!=";
  }
  if (literal.isKeyword)
    return holds(text === "~" || text === "" ? "null" : text.toLowerCase(), operator, literal.text);
  return holds(text, operator, literal.text);
}

/**
 * Applies a comparison to two numbers or two strings.
 *
 * @param left - The value in the file.
 * @param operator - The comparison.
 * @param right - The value of the filter.
 * @returns Whether it holds.
 */
function holds<T extends string | number>(left: T, operator: string, right: T): boolean {
  switch (operator) {
    case "==":
      return left === right;
    case "!=":
      return left !== right;
    case "<":
      return left < right;
    case "<=":
      return left <= right;
    case ">":
      return left > right;
    default:
      return left >= right;
  }
}

/**
 * Removes the quotes of a scalar written in quotes.
 *
 * @param scalar - The scalar as written, such as `'web'` or `"a\"b"`.
 * @returns Its text.
 */
function unquote(scalar: string): string {
  if (/^'.*'$/s.test(scalar)) return scalar.slice(1, -1).replaceAll("''", "'");
  if (/^".*"$/s.test(scalar)) return scalar.slice(1, -1).replace(/\\(.)/g, "$1");
  return scalar;
}
