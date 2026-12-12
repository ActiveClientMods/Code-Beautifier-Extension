import { ancestorsOf, isElement } from "./nodes";

/**
 * Returns one XPath step for an element: its name, followed by its position when
 * it has siblings of the same name, for example `item[2]`.
 *
 * @param element - The element.
 * @returns The step.
 */
export function xpathStep(element: Element): string {
  const siblings = element.parentElement ? Array.from(element.parentElement.children) : [element];
  const sameName = siblings.filter((sibling) => sibling.nodeName === element.nodeName);
  if (sameName.length < 2) return element.nodeName;
  return `${element.nodeName}[${sameName.indexOf(element) + 1}]`;
}

/**
 * Returns the absolute XPath of an element, for example `/orders/order[2]/items`.
 *
 * @param element - The element to describe.
 * @param topLevel - The top-level nodes of the document, where the path starts.
 * @returns The XPath, with names as written in the file.
 */
export function xpathOf(element: Element, topLevel: ReadonlySet<Node>): string {
  return "/" + [...ancestorsOf(element, topLevel), element].map(xpathStep).join("/");
}

/** A filter of a path step: a position counted from 1, or the namespace the element must be in. */
type StepFilter =
  | {
      /** The element's place among the elements the step matches under its parent, from 1, as in `[3]`. */
      readonly position: number;
    }
  | {
      /** The namespace URI the element must be in, as in `[namespace-uri()='…']`. */
      readonly namespace: string;
    };

/** One step of an absolute path. */
interface PathStep {
  /** Whether an element has the name the step asks for. */
  readonly matches: (element: Element) => boolean;
  /** The filters in brackets, applied in order. */
  readonly filters: readonly StepFilter[];
}

/** A name without a prefix, as far as paths need it. */
const LOCAL_NAME = String.raw`[^\s\[\]/{}:'"=()@*]+`;
/** The name test of a step: `Q{uri}name`, `*:name`, or a name as written in the file. */
const NAME_TEST = new RegExp(
  String.raw`^(?:Q\{([^}]*)\}(${LOCAL_NAME})|\*:(${LOCAL_NAME})|((?:${LOCAL_NAME}:)?${LOCAL_NAME}))`,
);
/** A filter in brackets: `[3]` or `[namespace-uri()='…']`. */
const FILTER = /^\[\s*(?:(\d+)|namespace-uri\(\)\s*=\s*(['"])(.*?)\2)\s*\]/;
/** A last step that points into an element rather than at one: an attribute or its text. */
const INNER_STEP = /^(?:@.*|text\(\)|node\(\))$/;

/**
 * Finds the element an absolute path points to.
 *
 * @remarks
 * Reads the paths that tools write to name one element, with an optional position on each step:
 * names as written in the file (`/Invoice/cac:InvoiceLine[3]`, as Copy XPath writes them),
 * `*:InvoiceLine[namespace-uri()='…'][3]` (Schematron and the KoSIT validator) and
 * `Q{uri}InvoiceLine[3]` (Saxon). A last step naming an attribute or `text()` points to its
 * element. Other XPath, such as `//` or tests on values, is not supported.
 *
 * @param path - The path.
 * @param topLevel - The top-level nodes of the document, where the path starts.
 * @returns The element, or null if the path is not supported or nothing matches it.
 */
export function findByPath(path: string, topLevel: ReadonlySet<Node>): Element | null {
  const steps = parsePath(path);
  if (!steps) return null;
  let candidates = [...topLevel].filter(isElement);
  let found: Element | null = null;
  for (const step of steps) {
    found = selectStep(step, candidates);
    if (!found) return null;
    candidates = Array.from(found.children);
  }
  return found;
}

/**
 * Tells whether {@link findByPath} can read a path.
 *
 * @param path - The path.
 * @returns Whether it is an absolute path of names, positions and namespace tests.
 */
export function canReadPath(path: string): boolean {
  return parsePath(path) !== null;
}

/**
 * Parses an absolute path into steps.
 *
 * @param path - The path, starting with `/`.
 * @returns The steps, or null if the path is not one {@link findByPath} reads.
 */
function parsePath(path: string): PathStep[] | null {
  const texts = splitSteps(path.trim());
  if (!texts) return null;
  if (texts.length > 1 && INNER_STEP.test(texts.at(-1) ?? "")) texts.pop();
  const steps: PathStep[] = [];
  for (const text of texts) {
    const step = parseStep(text);
    if (!step) return null;
    steps.push(step);
  }
  return steps;
}

/**
 * Splits an absolute path at the slashes between its steps.
 *
 * @remarks
 * Slashes inside brackets, braces and quotes belong to namespace URIs, not to the path.
 *
 * @param path - The path.
 * @returns The text of each step, or null if the path is not absolute or has an empty step.
 */
function splitSteps(path: string): string[] | null {
  if (!path.startsWith("/") || path.startsWith("//")) return null;
  const steps: string[] = [];
  let depth = 0;
  let quote = "";
  let start = 1;
  for (let i = 1; i <= path.length; i++) {
    const char = path.charAt(i);
    if (quote) {
      if (char === quote) quote = "";
    } else if (char === "'" || char === '"') quote = char;
    else if (char === "[" || char === "{") depth++;
    else if (char === "]" || char === "}") depth--;
    else if ((char === "/" && depth === 0) || i === path.length) {
      const step = path.slice(start, i).trim();
      if (!step) return null;
      steps.push(step);
      start = i + 1;
    }
  }
  return steps;
}

/**
 * Parses one step: a name test followed by filters in brackets.
 *
 * @param text - The step, such as `cac:InvoiceLine[3]`.
 * @returns The step, or null if it is not one {@link findByPath} reads.
 */
function parseStep(text: string): PathStep | null {
  const name = NAME_TEST.exec(text);
  if (!name) return null;
  const [whole, uri, qualifiedLocal, anyPrefixLocal, nameInFile] = name;
  let matches: PathStep["matches"];
  if (qualifiedLocal !== undefined) {
    matches = (element) => element.localName === qualifiedLocal && (element.namespaceURI ?? "") === uri;
  } else if (anyPrefixLocal !== undefined) {
    matches = (element) => element.localName === anyPrefixLocal;
  } else {
    matches = (element) => element.nodeName === nameInFile;
  }
  const filters: StepFilter[] = [];
  let rest = text.slice(whole.length).trim();
  while (rest) {
    const filter = FILTER.exec(rest);
    if (!filter) return null;
    const [match, position, , namespace] = filter;
    filters.push(position !== undefined ? { position: Number(position) } : { namespace: namespace ?? "" });
    rest = rest.slice(match.length).trim();
  }
  return { matches, filters };
}

/**
 * Picks the element a step selects among the children of the previous step's element.
 *
 * @param step - The step.
 * @param candidates - The elements to choose from.
 * @returns The first element left after the name test and the filters, or null if none is.
 */
function selectStep(step: PathStep, candidates: readonly Element[]): Element | null {
  let selected = candidates.filter(step.matches);
  for (const filter of step.filters) {
    if ("position" in filter) {
      const element = selected[filter.position - 1];
      selected = element ? [element] : [];
    } else {
      selected = selected.filter((element) => (element.namespaceURI ?? "") === filter.namespace);
    }
  }
  return selected[0] ?? null;
}
