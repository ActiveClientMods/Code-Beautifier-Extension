import { MAX_SEARCH_HIGHLIGHTS, SEARCH_DELAY_MS } from "../settings"
import { layoutOf } from "../xml/layout"
import { ancestorsOf, isCData, isComment, isElement, isProcessingInstruction, isText } from "../xml/nodes"
import { preservesWhitespace } from "../xml/whitespace"
import { CLASS, HIGHLIGHT } from "./classes"
import { appendButton, createElement } from "./dom"
import type { TreeView } from "./tree-view"

const INPUT_TITLE =
  "Find tags, attributes and text, also in folded parts (Ctrl+F · Enter: next · Shift+Enter: previous)"

/**
 * The search box of the toolbar.
 *
 * @remarks
 * Edge's own Ctrl+F cannot find text in folded parts, because their children are not
 * drawn yet. So matches are looked up in the XML itself, and each one is unfolded and
 * drawn when it is visited. Hits are marked with the CSS Custom Highlight API, which
 * highlights ranges of text without changing the elements of the view.
 */
export class Search {
  /** The element that holds the search box and its buttons. */
  readonly element = createElement("span", [CLASS.search, CLASS.beautifiedOnly])

  readonly #tree: TreeView
  readonly #isActive: () => boolean
  readonly #input = createElement("input", CLASS.searchInput)
  readonly #counter = createElement("span", CLASS.searchCounter)
  #query = ""
  #matches: Node[] = []
  #index = -1
  #currentLine: HTMLElement | null = null
  #timer = 0

  /**
   * @param tree - The view to search in.
   * @param isActive - Whether the search reacts to keyboard shortcuts. It does not in Source view.
   */
  constructor(tree: TreeView, isActive: () => boolean) {
    this.#tree = tree
    this.#isActive = isActive

    this.#input.type = "search"
    this.#input.placeholder = "Search"
    this.#input.spellcheck = false
    this.#input.title = INPUT_TITLE
    this.element.append(this.#input, this.#counter)
    appendButton(this.element, {
      label: "↑",
      title: "Previous match (Shift+Enter)",
      onClick: () => {
        this.#go(-1)
      },
    })
    appendButton(this.element, {
      label: "↓",
      title: "Next match (Enter)",
      onClick: () => {
        this.#go(1)
      },
    })

    this.#input.addEventListener("input", () => {
      clearTimeout(this.#timer)
      this.#timer = setTimeout(() => {
        this.#run(this.#input.value)
      }, SEARCH_DELAY_MS)
    })
    this.#input.addEventListener("keydown", (event) => {
      this.#onInputKey(event)
    })
    document.addEventListener("keydown", (event) => {
      this.#onPageKey(event)
    })
  }

  #onInputKey(event: KeyboardEvent): void {
    if (event.key === "Enter") {
      event.preventDefault()
      if (normalizeQuery(this.#input.value) === this.#query) this.#go(event.shiftKey ? -1 : 1)
      else this.#run(this.#input.value)
    } else if (event.key === "Escape") {
      this.#input.value = ""
      this.#run("")
      this.#input.blur()
    }
  }

  #onPageKey(event: KeyboardEvent): void {
    if (!this.#isActive()) return
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "f") {
      event.preventDefault()
      this.#input.focus()
      this.#input.select()
    } else if (event.key === "F3") {
      event.preventDefault()
      this.#go(event.shiftKey ? -1 : 1)
    }
  }

  #run(value: string): void {
    clearTimeout(this.#timer)
    this.#query = normalizeQuery(value)
    this.#matches = this.#query ? findMatches(this.#tree.topLevel, this.#query) : []
    this.#index = -1
    if (this.#matches.length > 0) this.#go(1)
    else this.#showCurrent(null)
  }

  /** Moves to the next match (`step` 1) or the previous one (`step` -1), wrapping around at the ends. */
  #go(step: number): void {
    const count = this.#matches.length
    if (count === 0) return
    this.#index = (this.#index + step + count) % count
    const match = this.#matches[this.#index]
    this.#showCurrent(match ? this.#tree.reveal(match) : null)
  }

  #showCurrent(line: HTMLElement | null): void {
    this.#currentLine?.classList.remove(CLASS.currentMatch)
    this.#currentLine = line
    line?.classList.add(CLASS.currentMatch)
    line?.scrollIntoView({ block: "center" })
    const noMatch = this.#query !== "" && this.#matches.length === 0
    this.#counter.textContent = this.#counterText()
    this.element.classList.toggle(CLASS.searchNoMatch, noMatch)
    this.#highlight()
  }

  #counterText(): string {
    if (!this.#query) return ""
    if (this.#matches.length === 0) return "No matches"
    return `${this.#index + 1} of ${this.#matches.length}`
  }

  #highlight(): void {
    CSS.highlights.delete(HIGHLIGHT.hit)
    CSS.highlights.delete(HIGHLIGHT.currentHit)
    if (!this.#query) return
    const hits = findTextRanges(this.#tree.element, this.#query, MAX_SEARCH_HIGHLIGHTS)
    CSS.highlights.set(HIGHLIGHT.hit, new Highlight(...hits))
    if (this.#currentLine) {
      const currentHits = findTextRanges(this.#currentLine, this.#query, MAX_SEARCH_HIGHLIGHTS)
      CSS.highlights.set(HIGHLIGHT.currentHit, new Highlight(...currentHits))
    }
  }
}

/** Search ignores case and surrounding spaces. */
function normalizeQuery(value: string): string {
  return value.trim().toLowerCase()
}

/**
 * Returns the XML nodes that contain the query, in document order, one for each line of the view.
 *
 * @param topLevel - The top-level nodes of the document.
 * @param query - The normalized query.
 */
function findMatches(topLevel: ReadonlySet<Node>, query: string): Node[] {
  const found: Node[] = []
  const visit = (node: Node): void => {
    if (searchableText(node)?.toLowerCase().includes(query)) {
      const owner = lineOwner(node, topLevel)
      if (found.at(-1) !== owner) found.push(owner)
    }
    node.childNodes.forEach(visit)
  }
  topLevel.forEach(visit)
  return found
}

/** Returns the text of a node that search looks at, as it appears in the view. */
function searchableText(node: Node): string | null {
  if (isElement(node)) {
    const attributes = Array.from(node.attributes, ({ name, value }) => `${name}="${value}"`)
    return [node.nodeName, ...attributes].join(" ")
  }
  if (isText(node) || isCData(node) || isComment(node)) return node.data
  if (isProcessingInstruction(node)) return `${node.target} ${node.data}`
  return null
}

/** Returns the node whose line shows `node`: the node itself, or the element whose line it is drawn on. */
function lineOwner(node: Node, topLevel: ReadonlySet<Node>): Node {
  const verbatim = [...ancestorsOf(node, topLevel), node].find((n) => isElement(n) && preservesWhitespace(n))
  if (verbatim) return verbatim
  const parent = node.parentNode
  const isInline = parent !== null && isElement(parent) && layoutOf(parent).kind === "inline"
  return !isElement(node) && !topLevel.has(node) && isInline ? parent : node
}

/**
 * Returns a range for every occurrence of the query in the text under `root`, also
 * where an occurrence spans several text nodes.
 *
 * @param root - The part of the view to search in.
 * @param query - The normalized query.
 * @param limit - The most ranges to return.
 */
function findTextRanges(root: Node, query: string, limit: number): Range[] {
  const texts: Text[] = []
  const starts: number[] = []
  let joined = ""
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) {
    const text = walker.currentNode as Text
    starts.push(joined.length)
    texts.push(text)
    joined += text.data
  }

  /** Index of the text node that holds the character at `offset`: the last one starting at or before it. */
  const textIndexAt = (offset: number): number => {
    let low = 0
    let high = starts.length - 1
    while (low < high) {
      const middle = Math.ceil((low + high) / 2)
      if ((starts[middle] ?? 0) <= offset) low = middle
      else high = middle - 1
    }
    return low
  }

  const ranges: Range[] = []
  const haystack = joined.toLowerCase()
  let at = haystack.indexOf(query)
  while (at >= 0 && ranges.length < limit) {
    const end = at + query.length
    const first = textIndexAt(at)
    const last = textIndexAt(end - 1)
    const startText = texts[first]
    const endText = texts[last]
    if (startText && endText) {
      const range = document.createRange()
      range.setStart(startText, at - (starts[first] ?? 0))
      range.setEnd(endText, end - (starts[last] ?? 0))
      ranges.push(range)
    }
    at = haystack.indexOf(query, end)
  }
  return ranges
}
