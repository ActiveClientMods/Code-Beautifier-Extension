import { button, h } from "./dom"
import { MAX_HIGHLIGHTS } from "./settings"
import { revealNode } from "./tree"
import { ancestorsOf, isCData, isComment, isElement, isPI, isText, layout, preservesSpace } from "./xml"

interface SearchOptions {
  /** Toolbar the search box is added to. */
  bar: HTMLElement
  /** The beautified view. */
  doc: HTMLElement
  /** Top-level XML nodes. */
  nodes: readonly Node[]
  /** Search only reacts to keys while this is true (not in Source view). */
  isActive: () => boolean
}

/*
 * Edge's own Ctrl+F cannot find text in folded parts, because their children are
 * not drawn yet. So matches are looked up in the XML itself, and each one is
 * unfolded and drawn when it is visited. Hits are highlighted with the CSS Custom
 * Highlight API, which marks ranges without changing the view's elements.
 */
export function createSearch({ bar, doc, nodes, isActive }: SearchOptions) {
  const topLevel = new Set(nodes)
  const box = bar.appendChild(h("span", "xb-search xb-pretty-only"))
  const input = box.appendChild(h("input", "xb-search-input"))
  input.type = "search"
  input.placeholder = "Search"
  input.spellcheck = false
  input.title = "Find tags, attributes and text, also in folded parts (Ctrl+F · Enter: next · Shift+Enter: previous)"
  const counter = box.appendChild(h("span", "xb-count"))
  button(box, "↑", "Previous match (Shift+Enter)", () => go(-1))
  button(box, "↓", "Next match (Enter)", () => go(1))

  let query = ""
  let matches: Node[] = []
  let index = -1
  let currentLine: HTMLElement | null = null
  let timer = 0

  input.addEventListener("input", () => {
    clearTimeout(timer)
    timer = window.setTimeout(() => run(input.value), 150)
  })
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault()
      if (input.value.trim().toLowerCase() !== query) run(input.value)
      else go(e.shiftKey ? -1 : 1)
    } else if (e.key === "Escape") {
      input.value = ""
      run("")
      input.blur()
    }
  })
  document.addEventListener("keydown", (e) => {
    if (!isActive()) return
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "f") {
      e.preventDefault()
      input.focus()
      input.select()
    } else if (e.key === "F3") {
      e.preventDefault()
      go(e.shiftKey ? -1 : 1)
    }
  })

  function run(value: string) {
    clearTimeout(timer)
    query = value.trim().toLowerCase()
    matches = query ? findMatches(nodes, query, topLevel) : []
    index = -1
    if (matches.length) go(1)
    else show(null)
  }

  function go(step: number) {
    if (!matches.length) return
    index = (index + step + matches.length) % matches.length
    const match = matches[index]
    show(match ? revealNode(match, topLevel) : null)
  }

  function show(line: HTMLElement | null) {
    currentLine?.classList.remove("xb-current")
    currentLine = line
    line?.classList.add("xb-current")
    line?.scrollIntoView({ block: "center" })
    counter.textContent = !query ? "" : matches.length ? `${index + 1} of ${matches.length}` : "No matches"
    box.classList.toggle("xb-no-match", Boolean(query) && !matches.length)
    paintHighlights()
  }

  function paintHighlights() {
    if (!("highlights" in CSS)) return
    CSS.highlights.delete("xb-hit")
    CSS.highlights.delete("xb-hit-current")
    if (!query) return
    CSS.highlights.set("xb-hit", new Highlight(...rangesOf(doc, query, MAX_HIGHLIGHTS)))
    if (currentLine)
      CSS.highlights.set("xb-hit-current", new Highlight(...rangesOf(currentLine, query, MAX_HIGHLIGHTS)))
  }
}

/** XML nodes containing the query, in document order, one per line of the view. */
function findMatches(nodes: readonly Node[], query: string, topLevel: ReadonlySet<Node>): Node[] {
  const found: Node[] = []
  const visit = (node: Node) => {
    if (searchableText(node)?.toLowerCase().includes(query)) {
      const owner = lineOwner(node, topLevel)
      if (found[found.length - 1] !== owner) found.push(owner)
    }
    node.childNodes.forEach(visit)
  }
  nodes.forEach(visit)
  return found
}

function searchableText(node: Node): string | null {
  if (isElement(node)) return [node.nodeName, ...Array.from(node.attributes, (a) => `${a.name}="${a.value}"`)].join(" ")
  if (isText(node) || isCData(node) || isComment(node)) return node.data
  if (isPI(node)) return `${node.target} ${node.data}`
  return null
}

/** The node whose line shows `node`: itself, or the element it is drawn inside of. */
function lineOwner(node: Node, topLevel: ReadonlySet<Node>): Node {
  const preserved = [...ancestorsOf(node, topLevel), node].find((n) => isElement(n) && preservesSpace(n))
  if (preserved) return preserved
  const parent = node.parentNode
  if (!isElement(node) && !topLevel.has(node) && parent && isElement(parent) && layout(parent).kind === "inline") {
    return parent
  }
  return node
}

/** Ranges of every occurrence of `query` in the text under `root`, also across element boundaries. */
function rangesOf(root: Node, query: string, limit: number): Range[] {
  const texts: Text[] = []
  const starts: number[] = []
  let joined = ""
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  let node = walker.nextNode()
  while (node) {
    if (isText(node)) {
      starts.push(joined.length)
      texts.push(node)
      joined += node.data
    }
    node = walker.nextNode()
  }

  // Index of the text node holding character `offset` (the last one starting at or before it).
  const nodeAt = (offset: number) => {
    let low = 0
    let high = starts.length - 1
    while (low < high) {
      const mid = (low + high + 1) >> 1
      if ((starts[mid] ?? 0) <= offset) low = mid
      else high = mid - 1
    }
    return low
  }

  const ranges: Range[] = []
  const haystack = joined.toLowerCase()
  let at = haystack.indexOf(query)
  while (at >= 0 && ranges.length < limit) {
    const first = nodeAt(at)
    const last = nodeAt(at + query.length - 1)
    const startNode = texts[first]
    const endNode = texts[last]
    if (startNode && endNode) {
      const range = document.createRange()
      range.setStart(startNode, at - (starts[first] ?? 0))
      range.setEnd(endNode, at + query.length - (starts[last] ?? 0))
      ranges.push(range)
    }
    at = haystack.indexOf(query, at + query.length)
  }
  return ranges
}
