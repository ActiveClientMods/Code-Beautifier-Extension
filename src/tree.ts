import { h, span } from "./dom"
import {
  ancestorsOf,
  contentOf,
  doctypeText,
  escapeAttr,
  escapeExact,
  escapeText,
  isCData,
  isComment,
  isDoctype,
  isElement,
  isNamespaceDecl,
  isPI,
  isText,
  layout,
  piText,
  reindent,
  textLines,
  wrapsAttributes,
} from "./xml"

/*
 * Every element becomes a block:
 *   div.xb-el > div.xb-open (opening tag line), div.xb-kids (children), div.xb-close
 * Leaf elements (empty, inline, raw) only have the opening line. Children are
 * rendered lazily, the first time a block is unfolded, which keeps big files fast.
 */

const elementOfBlock = new WeakMap<HTMLElement, Element>()
const viewOfNode = new WeakMap<Node, HTMLElement>()

export function elementOf(block: HTMLElement): Element {
  const el = elementOfBlock.get(block)
  if (!el) throw new Error("Not an element block")
  return el
}

export const childBox = (block: HTMLElement) => block.children[1] as HTMLElement

/** Blocks directly inside `parent` that can be folded. */
export const foldable = (parent: Element): HTMLElement[] =>
  Array.from(parent.children).filter((c): c is HTMLElement => c.matches(".xb-el:not(.xb-leaf)"))

export function renderNode(node: Node, depth: number): HTMLElement | null {
  const view = createView(node, depth)
  if (view) viewOfNode.set(node, view)
  return view
}

function createView(node: Node, depth: number): HTMLElement | null {
  if (isElement(node)) return renderElement(node, depth)
  if (isCData(node)) {
    const line = h("div", "xb-line")
    cdata(line, node.data)
    return line
  }
  if (isText(node)) {
    const line = h("div", "xb-line xb-text")
    withEntities(line, "xb-txt", textLines(node.data).map(escapeText).join("\n"))
    return line
  }
  if (isComment(node)) return h("div", "xb-line xb-comment", `<!--${reindent(node.data).join("\n")}-->`)
  if (isPI(node)) return h("div", "xb-line xb-pi", piText(node))
  if (isDoctype(node)) return h("div", "xb-line xb-pi", doctypeText(node))
  return null
}

function renderElement(el: Element, depth: number): HTMLElement {
  const block = h("div", "xb-el")
  elementOfBlock.set(block, el)
  const open = block.appendChild(h("div", "xb-line xb-open"))
  const lay = layout(el)

  if (lay.kind === "raw") {
    block.classList.add("xb-leaf", "xb-exact")
    open.title = 'xml:space="preserve": whitespace inside is shown exactly as in the file'
    renderExact(open, el)
    return block
  }
  if (lay.kind === "empty") {
    block.classList.add("xb-leaf")
    openTag(open, el, true)
    return block
  }
  if (lay.kind === "inline") {
    block.classList.add("xb-leaf")
    openTag(open, el, false)
    if (lay.cdata) cdata(open, lay.text)
    else withEntities(open, "xb-txt", (lay.exact ? escapeExact : escapeText)(lay.text))
    closeTag(open, el)
    return block
  }

  block.classList.add("xb-folded")
  block.dataset.depth = String(depth)
  open.appendChild(h("span", "xb-fold")).title = "Fold / unfold (Alt+click: everything inside too)"
  openTag(open, el, false)
  span(open, "xb-more", "…").title = foldedSummary(lay.children)
  closeTag(open.appendChild(h("span", "xb-inclose")), el)
  const kids = block.appendChild(h("div", `xb-kids xb-g${depth % 6}`))
  kids.dataset.pending = "1"
  closeTag(block.appendChild(h("div", "xb-line xb-close")), el)
  return block
}

function foldedSummary(children: readonly Node[]): string {
  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`
  const elements = children.filter(isElement).length
  const others = children.length - elements
  return plural(elements, "child element") + (others ? `, ${plural(others, "other node")}` : "") + " (click to unfold)"
}

/** Text that is already escaped. Entity references like &amp; get their own colour. */
function withEntities(parent: Element, className: string, escaped: string) {
  for (const part of escaped.split(/(&#?\w+;)/)) {
    if (part) span(parent, part.startsWith("&") ? "xb-ent" : className, part)
  }
}

function cdata(parent: Element, text: string) {
  span(parent, "xb-cdata", "<![CDATA[")
  span(parent, "xb-txt", text)
  span(parent, "xb-cdata", "]]>")
}

function qualifiedName(parent: Element, name: string, className: string) {
  const colon = name.indexOf(":")
  if (colon > 0) {
    span(parent, "xb-prefix", name.slice(0, colon + 1))
    span(parent, className, name.slice(colon + 1))
  } else {
    span(parent, className, name)
  }
}

function openTag(line: Element, el: Element, selfClose: boolean, noWrap = false) {
  span(line, "xb-p", "<")
  qualifiedName(line, el.nodeName, "xb-tag")
  const wrap = !noWrap && wrapsAttributes(el)
  let target: Element = line
  for (const attr of Array.from(el.attributes)) {
    target = wrap ? line.appendChild(h("span", "xb-attrline")) : line
    if (!wrap) span(target, null, " ")
    if (isNamespaceDecl(attr)) span(target, "xb-attr xb-ns", attr.name)
    else qualifiedName(target, attr.name, "xb-attr")
    span(target, "xb-p", "=")
    span(target, "xb-val", '"')
    withEntities(target, "xb-val", escapeAttr(attr.value))
    span(target, "xb-val", '"')
  }
  span(target, "xb-p", selfClose ? "/>" : ">")
}

function closeTag(parent: Element, el: Element) {
  const end = parent.appendChild(h("span", "xb-endtag"))
  span(end, "xb-p", "</")
  qualifiedName(end, el.nodeName, "xb-tag")
  span(end, "xb-p", ">")
}

/** Whitespace-preserving content: highlighted, with every character kept where it is. */
function renderExact(parent: Element, node: Node) {
  if (isElement(node)) {
    openTag(parent, node, !node.firstChild, true)
    if (node.firstChild) {
      node.childNodes.forEach((child) => renderExact(parent, child))
      closeTag(parent, node)
    }
  } else if (isCData(node)) {
    cdata(parent, node.data)
  } else if (isText(node)) {
    withEntities(parent, "xb-txt", escapeExact(node.data))
  } else if (isComment(node)) {
    span(parent, "xb-comment", `<!--${node.data}-->`)
  } else if (isPI(node)) {
    span(parent, "xb-pi", piText(node))
  }
}

function ensureChildren(block: HTMLElement) {
  const box = childBox(block)
  if (!box.dataset.pending) return
  delete box.dataset.pending
  const depth = Number(block.dataset.depth) + 1
  const fragment = document.createDocumentFragment()
  for (const child of contentOf(elementOf(block))) {
    const view = renderNode(child, depth)
    if (view) fragment.appendChild(view)
  }
  box.appendChild(fragment)
}

export function setFolded(block: HTMLElement, folded: boolean, deep = false) {
  if (!folded) ensureChildren(block)
  block.classList.toggle("xb-folded", folded)
  if (deep && !childBox(block).dataset.pending) {
    foldable(childBox(block)).forEach((child) => setFolded(child, folded, true))
  }
}

/** Shows `level` levels: shallower elements are unfolded, the rest folded. */
export function setLevel(container: HTMLElement, level: number) {
  const walk = (block: HTMLElement, depth: number) => {
    if (depth < level) {
      setFolded(block, false)
      foldable(childBox(block)).forEach((child) => walk(child, depth + 1))
    } else {
      setFolded(block, true, true)
    }
  }
  foldable(container).forEach((block) => walk(block, 0))
}

/** Unfolds whole levels while the number of visible lines stays under `budget`. The top level is always unfolded. */
export function openLevels(container: HTMLElement, budget: number) {
  let level = foldable(container)
  let first = true
  while (level.length) {
    const cost = level.reduce((n, block) => n + contentOf(elementOf(block)).length, 0)
    if (!first && cost > budget) break
    budget -= cost
    first = false
    level.forEach((block) => setFolded(block, false))
    level = level.flatMap((block) => foldable(childBox(block)))
  }
}

/**
 * Unfolds everything around an XML node and returns the line that shows it.
 * Nodes without a line of their own (text inside an inline or whitespace-preserving
 * element) are shown on their element's opening line.
 */
export function revealNode(node: Node, topLevel: ReadonlySet<Node>): HTMLElement | null {
  for (const ancestor of ancestorsOf(node, topLevel)) {
    const block = viewOfNode.get(ancestor)
    if (!block || block.classList.contains("xb-leaf")) break
    setFolded(block, false)
  }
  let current: Node | null = node
  while (current && !viewOfNode.has(current)) current = current.parentNode
  const view = current && viewOfNode.get(current)
  if (!view) return null
  return view.classList.contains("xb-el") ? (view.firstElementChild as HTMLElement) : view
}
