import type { PathStep, PathSyntax, Shape, Syntax } from "../language/syntax"
import type { TokenSink } from "../language/token-sink"
import type { YamlNode } from "./yaml-node"

const LINE: Shape<YamlNode> = { kind: "line" }
const LEAF: Shape<YamlNode> = { kind: "leaf" }

/** A key that a path can write after a dot. Others go in brackets and quotes. */
const PLAIN_KEY = /^[A-Za-z_][A-Za-z0-9_]*$/
/** One step of a path: `.key`, `[2]`, `['key']` or `["key"]`. */
const PATH_STEP = /^(?:\.([^.[\]'"\s]+)|\[\s*(\d+)\s*\]|\[\s*'((?:[^'\\]|\\.)*)'\s*\]|\[\s*"((?:[^"\\]|\\.)*)"\s*\])/

/**
 * How YAML is outlined and written: keys and list items are entries, comments and markers are lines.
 *
 * @remarks
 * Blocks end where their indentation ends, so they have no closing line.
 */
export class YamlSyntax implements Syntax<YamlNode> {
  readonly entryNoun = ["entry", "entries"] as const
  readonly paths: PathSyntax<YamlNode>

  /**
   * Creates the syntax of one file.
   *
   * @param nodes - The top-level nodes of the file, where paths start.
   */
  constructor(nodes: readonly YamlNode[]) {
    this.paths = new YamlPaths(nodes)
  }

  /**
   * Returns how a node is laid out: an entry or document with children is a block.
   *
   * @param node - A node.
   * @returns Its shape.
   */
  shapeOf(node: YamlNode): Shape<YamlNode> {
    if (node.kind === "line") return LINE
    return node.children.length > 0 ? { kind: "block", children: node.children } : LEAF
  }

  /**
   * Returns the node a node is nested in.
   *
   * @param node - A node.
   * @returns Its parent, or null at the top level.
   */
  parentOf(node: YamlNode): YamlNode | null {
    return node.parent
  }

  /**
   * Writes the line of a node, as it was built from the file.
   *
   * @param node - The node.
   * @param sink - Where the tokens go.
   */
  writeLine(node: YamlNode, sink: TokenSink): void {
    for (const piece of node.pieces) {
      if ("lineBreak" in piece) sink.lineBreak(piece.lineBreak)
      else sink.token(piece.kind, piece.text, piece.breaks)
    }
  }
}

/**
 * Paths like `$.spec.containers[0].image`, a subset of JSONPath that names one entry.
 *
 * @remarks
 * In a file with several documents, a path is looked up in each document in turn.
 */
class YamlPaths implements PathSyntax<YamlNode> {
  readonly name = "path"
  readonly hint = "$.path"
  readonly example = "$.spec.containers[0].image"
  readonly #nodes: readonly YamlNode[]

  /**
   * Creates the paths of one file.
   *
   * @param nodes - The top-level nodes.
   */
  constructor(nodes: readonly YamlNode[]) {
    this.#nodes = nodes
  }

  /**
   * Returns the step of an entry: its key or its index, and for a list item whose first key is
   * on its line, that key and value as the label.
   *
   * @param node - An entry or a document.
   * @returns The step, such as `containers` or `[0]`.
   */
  stepOf(node: YamlNode): PathStep {
    if (node.kind === "document") return { text: "---", label: `document ${String(node.key)}` }
    const label = node.mergedKey === null ? "" : `${node.mergedKey}: ${node.value ?? ""}`
    if (typeof node.key === "number") return { text: `[${String(node.key)}]`, label }
    return { text: node.key ?? "$", label }
  }

  /**
   * Returns the path of an entry within its document.
   *
   * @param node - An entry.
   * @returns The path, such as `$.metadata.labels['app.kubernetes.io/name']`.
   */
  pathOf(node: YamlNode): string {
    const steps: string[] = []
    for (let current: YamlNode | null = node; current; current = current.parent) {
      const { key } = current
      if (current.kind !== "entry" || key === null) continue
      if (typeof key === "number") steps.unshift(`[${String(key)}]`)
      else if (PLAIN_KEY.test(key)) steps.unshift(`.${key}`)
      else steps.unshift(`['${key.replace(/[\\']/g, "\\$&")}']`)
    }
    return "$" + steps.join("")
  }

  /**
   * Tells whether text is a path: `$` alone or followed by `.` or `[`.
   *
   * @param text - Text in the search box.
   * @returns Whether it is a path.
   */
  isPath(text: string): boolean {
    return /^\s*\$(?:$|\s*$|[.[])/.test(text)
  }

  /**
   * Finds the entry a path points to, in the first document that has it.
   *
   * @param path - The path.
   * @returns The entry, or null if the path cannot be read or nothing matches it.
   */
  find(path: string): YamlNode | null {
    const steps = parsePath(path.trim())
    if (!steps) return null
    const documents = this.#nodes.filter((node) => node.kind === "document")
    const roots = documents.length > 0 ? documents.map((document) => document.children) : [this.#nodes]
    for (const nodes of roots) {
      if (steps.length === 0) return documents[0] ?? nodes.find((node) => node.kind === "entry") ?? null
      const found = descend(nodes, steps)
      if (found) return found
    }
    return null
  }
}

/**
 * Splits a path into its steps.
 *
 * @param path - The path, starting with `$`.
 * @returns The keys and indexes, or null if the path cannot be read.
 */
function parsePath(path: string): (string | number)[] | null {
  if (!path.startsWith("$")) return null
  const steps: (string | number)[] = []
  let rest = path.slice(1).trim()
  while (rest) {
    const match = PATH_STEP.exec(rest)
    if (!match) return null
    const [whole, dotted, index, singleQuoted, doubleQuoted] = match
    if (index !== undefined) steps.push(Number(index))
    else steps.push((dotted ?? singleQuoted ?? doubleQuoted ?? "").replace(/\\(.)/g, "$1"))
    rest = rest.slice(whole.length).trim()
  }
  return steps
}

/**
 * Follows the steps of a path down from some entries.
 *
 * @param nodes - The entries the first step chooses from.
 * @param steps - The keys and indexes.
 * @returns The entry the last step leads to, or null.
 */
function descend(nodes: readonly YamlNode[], steps: readonly (string | number)[]): YamlNode | null {
  let current = null as YamlNode | null
  let candidates = nodes
  for (const step of steps) {
    // A key written on its list item's line leads to the item.
    if (current?.mergedKey === step) continue
    const next: YamlNode | undefined = candidates.find((node) => node.kind === "entry" && node.key === step)
    if (!next) return null
    current = next
    candidates = next.children
  }
  return current
}
