import { CST } from "yaml"
import type { BreakIndent, TokenKind } from "../language/token-sink"
import { type LinePiece, OutlineNode } from "../language/outline-node"

/** The outline of a YAML file and its counts. */
export interface YamlOutline {
  /** The top-level nodes. */
  readonly nodes: readonly OutlineNode[]
  /** How many keys and list items there are. */
  readonly entries: number
  /** How deeply they nest, where the top level is level 1. */
  readonly depth: number
}

/** Plain scalars the core schema reads as null or a boolean. */
const KEYWORD = /^(?:~|null|Null|NULL|true|True|TRUE|false|False|FALSE)$/
/** Plain scalars the core schema reads as a number. */
const NUMBER =
  /^(?:[-+]?(?:\d+|0o[0-7]+|0x[\dA-Fa-f]+)|[-+]?(?:\.\d+|\d+(?:\.\d*)?)(?:[eE][-+]?\d+)?|[-+]?\.(?:inf|Inf|INF)|\.(?:nan|NaN|NAN))$/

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
  return new OutlineBuilder(step).build(tokens)
}

/** A key with its value in a block map, rather than comments at its end. */
type Pair = Extract<CST.BlockMap["items"][number], { sep: CST.SourceToken[] }>

/** Comments found while a line is built, by where they go. */
interface Comments {
  /** On lines of their own before the entry. */
  readonly before: string[]
  /** On lines of their own after the entry's line: first among its children, or after it. */
  readonly inside: string[]
}

/** Builds the outline, keeping count of the entries. */
class OutlineBuilder {
  /** What follows a list item's `-`, so a map written on its line lines up with its other keys. */
  readonly #dashGap: string
  /** How many spaces Copy indents a level by. */
  readonly #stepLength: number
  #entries = 0
  #depth = 0

  /**
   * Creates a builder.
   *
   * @param step - The indentation per level that Copy uses.
   */
  constructor(step: string) {
    this.#dashGap = " ".repeat(Math.max(1, step.length - 1))
    this.#stepLength = step.length
  }

  /**
   * Builds the outline of a file.
   *
   * @param tokens - The tokens of the whole file.
   * @returns The outline.
   */
  build(tokens: readonly CST.Token[]): YamlOutline {
    const nodes: OutlineNode[] = []
    const isMultiDocument = tokens.filter((token) => token.type === "document").length > 1
    let index = 0
    for (const token of tokens) {
      if (token.type === "comment") nodes.push(lineOf(null, "comment", token.source))
      else if (token.type === "directive") nodes.push(lineOf(null, "keyword", token.source))
      else if (token.type === "doc-end") nodes.push(...this.#documentEnd(token))
      else if (token.type === "document") nodes.push(...this.#document(token, isMultiDocument, ++index))
    }
    return { nodes, entries: this.#entries, depth: this.#depth }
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
    const line = new LineBuilder(this.#dashGap)
    const comments: Comments = { before: [], inside: [] }
    const hasStart = document.start.some((token) => token.type === "doc-start")
    if (isMultiDocument && !hasStart) line.word("punctuation", "---")
    this.#sourceTokens(document.start, line, comments)
    const holder = isMultiDocument ? new OutlineNode("document", null) : null
    if (holder) holder.key = index
    const children: OutlineNode[] = []
    let value: string | null = null
    const content = document.value
    const isBlock = content?.type === "block-map" || content?.type === "block-seq"
    if (content?.type === "block-map" || content?.type === "block-seq") {
      children.push(...this.#collection(content, holder, 1))
    } else if (content) {
      value = this.#inlineValue(content, line, comments)
      this.#count(1)
    }
    const after = (document.end ?? []).filter((token) => token.type === "comment").map((token) => token.source)
    const top: OutlineNode[] = linesOf(null, comments.before)
    let node: OutlineNode | null = holder
    if (!node && (hasStart || !line.isEmpty)) node = new OutlineNode(content && !isBlock ? "entry" : "line", null)
    if (node) {
      node.pieces.push(...line.finish())
      node.value = value
      top.push(node)
    }
    const rest = [...linesOf(holder, comments.inside), ...children, ...linesOf(holder, after)]
    if (holder) holder.children.push(...rest)
    else top.push(...rest)
    return top
  }

  /**
   * Builds the `...` line that ends a document.
   *
   * @param token - Its token.
   * @returns The line, and comments on lines after it.
   */
  #documentEnd(token: CST.DocumentEnd): OutlineNode[] {
    const line = new LineBuilder(this.#dashGap)
    const comments: Comments = { before: [], inside: [] }
    line.word("punctuation", token.source)
    this.#sourceTokens(token.end ?? [], line, comments)
    const node = new OutlineNode("line", null)
    node.pieces.push(...line.finish())
    return [node, ...linesOf(null, comments.inside)]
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
    const nodes: OutlineNode[] = []
    if (token.type === "block-map") {
      for (const item of token.items) this.#mapItem(item, parent, level, nodes)
      return nodes
    }
    let index = 0
    for (const item of token.items) {
      if (this.#sequenceItem(item, index, parent, level, nodes)) index++
    }
    return nodes
  }

  /**
   * Builds a key with its value.
   *
   * @param item - The item of the block map.
   * @param parent - The node it is nested in.
   * @param level - Its level.
   * @param nodes - Where it and the comments around it go.
   */
  #mapItem(item: CST.BlockMap["items"][number], parent: OutlineNode | null, level: number, nodes: OutlineNode[]): void {
    if (item.sep === undefined) {
      nodes.push(...linesOf(parent, commentsIn(item.start)))
      return
    }
    const line = new LineBuilder(this.#dashGap)
    const comments: Comments = { before: [], inside: [] }
    const entry = new OutlineNode("entry", parent)
    this.#count(level)
    entry.key = this.#pairInto(item, line, comments)
    const { value } = item
    let children: OutlineNode[] = []
    if (value?.type === "block-map" || value?.type === "block-seq") children = this.#collection(value, entry, level + 1)
    else if (value) entry.value = this.#inlineValue(value, line, comments)
    this.#place(entry, line, comments, children, nodes)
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
   * @param nodes - Where it and the comments around it go.
   * @returns Whether it is an item, rather than comments at the end of the list.
   */
  #sequenceItem(
    item: CST.BlockSequence["items"][number],
    index: number,
    parent: OutlineNode | null,
    level: number,
    nodes: OutlineNode[],
  ): boolean {
    if (!item.value && !item.start.some((token) => token.type === "seq-item-ind")) {
      nodes.push(...linesOf(parent, commentsIn(item.start)))
      return false
    }
    const line = new LineBuilder(this.#dashGap)
    const comments: Comments = { before: [], inside: [] }
    const entry = new OutlineNode("entry", parent)
    entry.key = index
    this.#count(level)
    this.#sourceTokens(item.start, line, comments)
    const { value } = item
    let children: OutlineNode[] = []
    const [first, ...rest] = value?.type === "block-map" ? value.items : []
    if (first?.sep !== undefined && isCompact(first)) {
      this.#count(level + 1)
      entry.mergedKey = this.#pairInto(first, line, comments)
      if (first.value) entry.value = this.#inlineValue(first.value, line, comments)
      for (const pair of rest) this.#mapItem(pair, entry, level + 1, children)
    } else if (value?.type === "block-map" || value?.type === "block-seq") {
      children = this.#collection(value, entry, level + 1)
    } else if (value) {
      entry.value = this.#inlineValue(value, line, comments)
    }
    this.#place(entry, line, comments, children, nodes)
    return true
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
    this.#sourceTokens(item.start, line, comments)
    const { key } = item
    if (key) this.#key(key, line, comments)
    this.#sourceTokens(item.sep, line, comments, item.explicitKey === true)
    return key ? keyText(key) : ""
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
      line.word("plain", dedentRest(CST.stringify(key).trimEnd()), "deeper")
    } else if (isFlowScalar(key)) {
      line.word(key.type === "alias" ? "anchor" : "key", reflow(key.source), "deeper")
      this.#sourceTokens(key.end ?? [], line, comments)
    } else {
      this.#inlineValue(key, line, comments)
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
      const text = reflow(value.source)
      line.word(scalarKind(value), text, "deeper")
      this.#sourceTokens(value.end ?? [], line, comments)
      return value.type === "alias" ? null : text
    }
    if (value.type === "block-scalar") {
      const props = value.props.filter(isSourceToken)
      const header = props.find((token) => token.type === "block-scalar-header")?.source ?? "|"
      // An indentation indicator counts from the parent's indentation, which Copy changes.
      line.word("punctuation", header.replace(/[1-9]/, String(this.#stepLength)))
      this.#sourceTokens(
        props.filter((token) => token.type !== "block-scalar-header"),
        line,
        comments,
      )
      line.body(blockScalarBody(value, header))
      return null
    }
    if (value.type === "flow-collection") this.#flow(value, line, comments)
    return null
  }

  /**
   * Writes a flow collection, such as `[a, b]` or `{x: 1}`, on one line.
   *
   * @param collection - Its token.
   * @param line - The line it goes on.
   * @param comments - Where comments go.
   */
  #flow(collection: CST.FlowCollection, line: LineBuilder, comments: Comments): void {
    line.open("punctuation", collection.start.source)
    for (const item of collection.items) {
      this.#flowTokens(item.start, line)
      if (item.key) this.#flowNode(item.key, "key", line, comments)
      if (item.sep) this.#flowTokens(item.sep, line)
      if (item.value) this.#flowNode(item.value, "value", line, comments)
    }
    for (const token of collection.end) {
      if (token.type === "flow-map-end" || token.type === "flow-seq-end") line.glue("punctuation", token.source)
      else if (token.type === "comment") line.comment(token.source, comments)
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
  #flowNode(token: CST.Token, role: "key" | "value", line: LineBuilder, comments: Comments): void {
    if (token.type === "flow-collection") {
      this.#flow(token, line, comments)
    } else if (isFlowScalar(token)) {
      const kind = role === "key" && token.type !== "alias" ? "key" : scalarKind(token)
      line.word(kind, reflow(token.source), "deeper")
      this.#flowTokens(token.end ?? [], line)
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
  #flowTokens(tokens: readonly CST.SourceToken[], line: LineBuilder): void {
    for (const token of tokens) {
      switch (token.type) {
        case "comma":
        case "map-value-ind":
          line.glue("punctuation", token.source)
          break
        case "explicit-key-ind":
          line.word("punctuation", token.source)
          break
        case "anchor":
          line.word("anchor", token.source)
          break
        case "tag":
          line.word("typeTag", token.source)
          break
        case "comment":
          line.word("comment", token.source)
          line.lineBreak("deeper")
          break
        default:
          break
      }
    }
  }

  /**
   * Writes the indicators, properties and comments around the parts of a block entry.
   *
   * @param tokens - The tokens.
   * @param line - The line they go on.
   * @param comments - Where comments go.
   * @param isExplicitKey - Whether the `:` starts a line of its own, after a `?` key.
   */
  #sourceTokens(
    tokens: readonly CST.SourceToken[],
    line: LineBuilder,
    comments: Comments,
    isExplicitKey = false,
  ): void {
    for (const token of tokens) {
      switch (token.type) {
        case "comment":
          line.comment(token.source, comments)
          break
        case "newline":
          line.newline()
          break
        case "anchor":
          line.word("anchor", token.source)
          break
        case "tag":
          line.word("typeTag", token.source)
          break
        case "seq-item-ind":
          line.dash()
          break
        case "explicit-key-ind":
        case "doc-start":
          line.word("punctuation", token.source)
          break
        case "map-value-ind":
          if (isExplicitKey) {
            line.lineBreak("same")
            line.word("punctuation", ":")
          } else {
            line.glue("punctuation", ":")
          }
          break
        default:
          break
      }
    }
  }

  /**
   * Puts an entry and the comments around it in their places.
   *
   * @param entry - The entry.
   * @param line - Its line.
   * @param comments - The comments found while its line was built.
   * @param children - Its children.
   * @param nodes - Where it goes.
   */
  #place(
    entry: OutlineNode,
    line: LineBuilder,
    comments: Comments,
    children: OutlineNode[],
    nodes: OutlineNode[],
  ): void {
    entry.pieces.push(...line.finish())
    nodes.push(...linesOf(entry.parent, comments.before), entry)
    if (children.length > 0) entry.children.push(...linesOf(entry, comments.inside), ...children)
    else nodes.push(...linesOf(entry.parent, comments.inside))
  }

  /**
   * Counts an entry.
   *
   * @param level - Its level, where the top level is 1.
   */
  #count(level: number): void {
    this.#entries++
    this.#depth = Math.max(this.#depth, level)
  }
}

/**
 * Collects the pieces of one line, with a space between words and comments at the end.
 *
 * @remarks
 * Comments must end a line, so a comment found in the middle of it waits until the line is done.
 */
class LineBuilder {
  readonly #pieces: LinePiece[] = []
  readonly #dashGap: string
  readonly #trailing: string[] = []
  /** What goes before the next word. */
  #space = ""
  /** Whether a line break has come since the line's first word. */
  #broken = false

  /**
   * Creates an empty line.
   *
   * @param dashGap - What follows a list item's `-`.
   */
  constructor(dashGap: string) {
    this.#dashGap = dashGap
  }

  /**
   * Whether nothing is written yet.
   *
   * @returns Whether the line is empty.
   */
  get isEmpty(): boolean {
    return this.#pieces.length === 0
  }

  /**
   * Writes a word, after a space if something comes before it.
   *
   * @param kind - What it is.
   * @param text - The text.
   * @param breaks - How the lines after a line break in it are indented.
   */
  word(kind: TokenKind, text: string, breaks?: BreakIndent): void {
    if (this.#space) this.#pieces.push({ kind: "plain", text: this.#space })
    this.#pieces.push(breaks ? { kind, text, breaks } : { kind, text })
    this.#space = " "
  }

  /**
   * Writes a word right after the one before, such as `:` after a key.
   *
   * @param kind - What it is.
   * @param text - The text.
   */
  glue(kind: TokenKind, text: string): void {
    this.#pieces.push({ kind, text })
    this.#space = " "
  }

  /**
   * Writes a word that the next one follows without a space, such as `[`.
   *
   * @param kind - What it is.
   * @param text - The text.
   */
  open(kind: TokenKind, text: string): void {
    this.word(kind, text)
    this.#space = ""
  }

  /** Writes the `-` of a list item. */
  dash(): void {
    this.word("punctuation", "-")
    this.#space = this.#dashGap
  }

  /**
   * Places a comment: at the end of this line if it is on it, or on a line of its own.
   *
   * @param text - The comment, with its `#`.
   * @param comments - Where comments on lines of their own go.
   */
  comment(text: string, comments: Comments): void {
    if (this.isEmpty) comments.before.push(text)
    else if (this.#broken) comments.inside.push(text)
    else this.#trailing.push(text)
  }

  /** Notes a line break in the file. Comments after it are not on this line. */
  newline(): void {
    if (!this.isEmpty) this.#broken = true
  }

  /**
   * Starts a new line inside this one, after the comments that wait for the end of the line.
   *
   * @param indent - How it is indented.
   */
  lineBreak(indent: "same" | "deeper"): void {
    this.#flushComments()
    this.#pieces.push({ lineBreak: indent })
    this.#space = ""
    this.#broken = false
  }

  /**
   * Writes the content of a block scalar on the lines after this one.
   *
   * @param text - The content, without indentation.
   */
  body(text: string): void {
    this.#flushComments()
    if (text) this.#pieces.push({ kind: "value", text: `\n${text}`, breaks: "deeper" })
  }

  /**
   * Ends the line.
   *
   * @returns Its pieces.
   */
  finish(): LinePiece[] {
    this.#flushComments()
    return this.#pieces
  }

  /** Writes the comments that wait for the end of the line. */
  #flushComments(): void {
    for (const text of this.#trailing.splice(0)) this.word("comment", text)
  }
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
  const node = new OutlineNode("line", parent)
  node.pieces.push({ kind, text })
  return node
}

/**
 * Creates a comment line for each comment.
 *
 * @param parent - The node they are nested in.
 * @param comments - The comments.
 * @returns The lines.
 */
function linesOf(parent: OutlineNode | null, comments: readonly string[]): OutlineNode[] {
  return comments.map((comment) => lineOf(parent, "comment", comment))
}

/**
 * Returns the comments among tokens.
 *
 * @param tokens - The tokens.
 * @returns The text of each comment.
 */
function commentsIn(tokens: readonly CST.SourceToken[]): string[] {
  return tokens.filter((token) => token.type === "comment").map((token) => token.source)
}

/**
 * Tells whether a token is a single piece of the source, such as an indicator or a comment.
 *
 * @param token - The token.
 * @returns Whether it is one.
 */
function isSourceToken(token: CST.Token): token is CST.SourceToken {
  return !CST.isScalar(token) && !CST.isCollection(token) && "source" in token
}

/**
 * Tells whether a token is a scalar written in flow style, or an alias.
 *
 * @param token - The token.
 * @returns Whether it is one.
 */
function isFlowScalar(token: CST.Token): token is CST.FlowScalar {
  return (
    token.type === "scalar" ||
    token.type === "single-quoted-scalar" ||
    token.type === "double-quoted-scalar" ||
    token.type === "alias"
  )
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
function isCompact(pair: Pair): boolean {
  const { key, value } = pair
  if (pair.explicitKey === true || !key || !isFlowScalar(key) || key.source.includes("\n")) return false
  if ([...pair.start, ...pair.sep].some((token) => token.type === "comment")) return false
  if (!value) return true
  if (isFlowScalar(value)) return !value.source.includes("\n")
  return value.type === "flow-collection" && !CST.stringify(value).includes("#")
}

/**
 * Returns what kind of token a flow scalar is: a string, a number, a keyword or an alias.
 *
 * @param scalar - The scalar.
 * @returns Its kind.
 */
function scalarKind(scalar: CST.FlowScalar): TokenKind {
  if (scalar.type === "alias") return "anchor"
  if (scalar.type !== "scalar") return "value"
  if (KEYWORD.test(scalar.source)) return "keyword"
  return NUMBER.test(scalar.source) ? "number" : "value"
}

/**
 * Returns a key as paths name it: plain and quoted keys without quotes and escapes, other keys
 * as written.
 *
 * @param key - The key's token.
 * @returns The key.
 */
function keyText(key: CST.Token): string {
  if (key.type === "alias" || !CST.isScalar(key)) return CST.stringify(key).trim()
  return CST.resolveAsScalar(key).value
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
function reflow(source: string): string {
  if (!source.includes("\n")) return source
  return source
    .split("\n")
    .map((line, index) => (index === 0 ? line : line.trimStart()))
    .join("\n")
}

/**
 * Removes the indentation that the lines after the first share, keeping how they are indented
 * relative to each other.
 *
 * @param text - The text.
 * @returns The text, dedented.
 */
function dedentRest(text: string): string {
  const [first = "", ...rest] = text.split("\n")
  const indents = rest.filter((line) => line.trim()).map((line) => line.length - line.trimStart().length)
  const shared = indents.length > 0 ? Math.min(...indents) : 0
  return [first, ...rest.map((line) => line.slice(shared))].join("\n")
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
function blockScalarBody(scalar: CST.BlockScalar, header: string): string {
  const lines = scalar.source.split("\n")
  if (lines.at(-1) === "") lines.pop()
  if (!header.includes("+")) while (lines.length > 0 && !lines.at(-1)?.trim()) lines.pop()
  const firstContent = lines.find((line) => line.trim())
  const detected = firstContent === undefined ? 0 : firstContent.length - firstContent.trimStart().length
  const explicit = Number(/[1-9]/.exec(header)?.[0] ?? 0)
  const indent = explicit > 0 ? Math.min(detected, scalar.indent + explicit) : detected
  return lines.map((line) => (line.trim() ? line.slice(indent) : line.slice(Math.min(indent, line.length)))).join("\n")
}
