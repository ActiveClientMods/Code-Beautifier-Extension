import type { ParseError } from "../parsed-file"
import { hasLongOpeningTag, layoutOf, type Layout } from "../xml/layout"
import {
  commentMarkup,
  doctypeMarkup,
  escapeText,
  escapeVerbatimText,
  processingInstructionMarkup,
} from "../xml/markup"
import {
  ancestorsOf,
  isCData,
  isComment,
  isDocumentType,
  isElement,
  isProcessingInstruction,
  isText,
  visibleChildren,
} from "../xml/nodes"
import { dedentLines, displayLines } from "../xml/whitespace"
import { CLASS, guideClass } from "./classes"
import { appendSpan, createElement } from "./dom"
import { pluralize } from "./plural"
import { appendCData, appendClosingTag, appendEscaped, appendOpeningTag, appendVerbatim } from "./syntax"

/** The parts of a block that only elements with children on their own lines have. */
interface FoldableParts {
  /** Holds the views of the children, indented and with an indent guide. */
  readonly childBox: HTMLElement
  readonly closingLine: HTMLElement
  /** Children are drawn the first time the block is unfolded, which keeps big files fast. */
  childrenDrawn: boolean
}

/**
 * The view of one XML element.
 *
 * @remarks
 * The view is a `div` holding the opening line. Foldable elements also have a box
 * for their children and a closing line after it.
 */
export interface Block {
  /** The XML element shown. */
  readonly element: Element
  /** The block of the parent element, or null at the top level. */
  readonly parent: Block | null
  readonly depth: number
  readonly view: HTMLElement
  readonly openingLine: HTMLElement
  /** Null for elements drawn on one line, which cannot be folded. */
  readonly foldable: FoldableParts | null
}

const FOLD_TOGGLE_TITLE = "Fold / unfold (Alt+click: everything inside too)"
const VERBATIM_TITLE = 'xml:space="preserve": whitespace inside is shown exactly as in the file'
const UNSURE_TITLE = "Edge stopped reading near here, so this closing tag may be missing from the file"

/** The beautified, foldable view of a document. */
export class TreeView {
  /** The element that holds the whole view. */
  readonly element: HTMLElement = createElement("div", CLASS.tree)
  /** The top-level nodes of the document. */
  readonly topLevel: ReadonlySet<Node>

  readonly #blockOfView = new WeakMap<Element, Block>()
  readonly #viewOfNode = new WeakMap<Node, HTMLElement>()

  /**
   * @param nodes - The top-level nodes of the document.
   * @param declaration - The `<?xml ...?>` declaration, shown on the first line if not empty.
   */
  constructor(nodes: readonly Node[], declaration: string) {
    this.topLevel = new Set(nodes)
    if (declaration) {
      this.element.appendChild(createElement("div", [CLASS.line, CLASS.processingInstruction], declaration))
    }
    for (const node of nodes) {
      const view = this.#render(node, null)
      if (view) this.element.appendChild(view)
    }
    this.element.addEventListener("click", (event) => {
      this.#onClick(event)
    })
  }

  /** Returns whether a click on `target` is meant for folding, and not for selecting a tag. */
  static isFoldControl(target: Element): boolean {
    return target.closest(`.${CLASS.foldToggle}, .${CLASS.foldedMore}`) !== null
  }

  /** Returns the block that contains `target`, if there is one. */
  blockAt(target: EventTarget | null): Block | null {
    if (!(target instanceof Element)) return null
    const view = target.closest(`.${CLASS.element}`)
    return view ? (this.#blockOfView.get(view) ?? null) : null
  }

  /** Returns the blocks from the top level down to `block`, which is the last one. */
  pathTo(block: Block): Block[] {
    const path: Block[] = []
    let current: Block | null = block
    while (current) {
      path.unshift(current)
      current = current.parent
    }
    return path
  }

  isFolded(block: Block): boolean {
    return block.view.classList.contains(CLASS.folded)
  }

  /**
   * Folds or unfolds a block. Blocks that cannot be folded are left as they are.
   *
   * @param block - The block to change.
   * @param folded - Whether it is folded afterwards.
   * @param deep - Whether every block inside it changes too.
   */
  setFolded(block: Block, folded: boolean, deep = false): void {
    const parts = block.foldable
    if (!parts) return
    if (!folded) this.#drawChildren(block, parts)
    block.view.classList.toggle(CLASS.folded, folded)
    if (deep && parts.childrenDrawn) {
      for (const child of this.#foldableChildren(block)) this.setFolded(child, folded, true)
    }
  }

  /** Shows `level` levels of elements: blocks above that level are unfolded, the rest folded. */
  showLevels(level: number): void {
    const show = (block: Block, depth: number): void => {
      if (depth >= level) {
        this.setFolded(block, true, true)
        return
      }
      this.setFolded(block, false)
      for (const child of this.#foldableChildren(block)) show(child, depth + 1)
    }
    for (const block of this.#foldableBlocksIn(this.element)) show(block, 0)
  }

  /**
   * Unfolds one whole level after the other, as long as no more than about `budget`
   * lines become visible. The top level is always unfolded.
   */
  unfoldWithinBudget(budget: number): void {
    let level = this.#foldableBlocksIn(this.element)
    let remaining = budget
    let isTopLevel = true
    while (level.length > 0) {
      const lines = level.reduce((sum, block) => sum + visibleChildren(block.element).length, 0)
      if (!isTopLevel && lines > remaining) return
      remaining -= lines
      isTopLevel = false
      for (const block of level) this.setFolded(block, false)
      level = level.flatMap((block) => this.#foldableChildren(block))
    }
  }

  /**
   * Unfolds everything around an XML node and returns the line that shows it.
   *
   * @remarks
   * Nodes without a line of their own, such as text inside an element drawn on one
   * line, are shown on the opening line of their element.
   */
  reveal(node: Node): HTMLElement | null {
    for (const ancestor of ancestorsOf(node, this.topLevel)) {
      const block = this.#blockOfNode(ancestor)
      if (!block?.foldable) break
      this.setFolded(block, false)
    }
    let current: Node | null = node
    while (current && !this.#viewOfNode.has(current)) current = current.parentNode
    const view = current && this.#viewOfNode.get(current)
    if (!view) return null
    return this.#blockOfView.get(view)?.openingLine ?? view
  }

  /** Unfolds the blocks around `block` and scrolls it into view. */
  scrollToBlock(block: Block): void {
    for (const ancestor of this.pathTo(block).slice(0, -1)) this.setFolded(ancestor, false)
    block.view.scrollIntoView({ block: "center" })
  }

  /**
   * Shows where Edge stopped reading a broken file and returns the marker line.
   *
   * @remarks
   * The last branch is unfolded, so the end of what Edge read is visible. The closing
   * tags along it are marked as unsure, because Edge added them itself and they may be
   * missing from the file.
   */
  markWhereReadingStopped(error: ParseError): HTMLElement {
    let box = this.element
    let block = this.#foldableBlocksIn(this.element).at(-1)
    while (block?.foldable) {
      const { childBox, closingLine } = block.foldable
      this.setFolded(block, false)
      block.view.classList.add(CLASS.unsure)
      closingLine.title = UNSURE_TITLE
      box = childBox
      const last = box.lastElementChild ? this.#blockOfView.get(box.lastElementChild) : undefined
      if (last && !last.foldable) {
        last.view.classList.add(CLASS.unsure)
        last.view.title = UNSURE_TITLE
      }
      block = last
    }
    const where = error.position
      ? `. The error is at line ${error.position.line}, column ${error.position.column}.`
      : ""
    const text = `⚠ Last content Edge could read is above${where}`
    return box.appendChild(createElement("div", [CLASS.line, CLASS.readingStopped], text))
  }

  #onClick(event: MouseEvent): void {
    const block = this.blockAt(event.target)
    if (!block || !(event.target instanceof Element)) return
    if (event.target.closest(`.${CLASS.foldToggle}`)) {
      this.setFolded(block, !this.isFolded(block), event.altKey)
    } else if (event.target.closest(`.${CLASS.foldedMore}`)) {
      this.setFolded(block, false, event.altKey)
    }
  }

  #render(node: Node, parent: Block | null): HTMLElement | null {
    const view = isElement(node) ? this.#renderElement(node, parent) : renderNonElement(node)
    if (view) this.#viewOfNode.set(node, view)
    return view
  }

  #renderElement(element: Element, parent: Block | null): HTMLElement {
    const view = createElement("div", CLASS.element)
    const openingLine = view.appendChild(createElement("div", [CLASS.line, CLASS.openingLine]))
    const layout = layoutOf(element)
    const depth = parent ? parent.depth + 1 : 0
    let foldable: FoldableParts | null = null
    if (layout.kind === "block") {
      foldable = appendFoldableParts(view, openingLine, element, layout.children, depth)
    } else {
      view.classList.add(CLASS.leaf)
      drawLeaf(view, openingLine, element, layout)
    }
    this.#blockOfView.set(view, { element, parent, depth, view, openingLine, foldable })
    return view
  }

  #drawChildren(block: Block, parts: FoldableParts): void {
    if (parts.childrenDrawn) return
    parts.childrenDrawn = true
    const fragment = document.createDocumentFragment()
    for (const child of visibleChildren(block.element)) {
      const view = this.#render(child, block)
      if (view) fragment.appendChild(view)
    }
    parts.childBox.appendChild(fragment)
  }

  #blockOfNode(node: Node): Block | undefined {
    const view = this.#viewOfNode.get(node)
    return view && this.#blockOfView.get(view)
  }

  #foldableChildren(block: Block): Block[] {
    return block.foldable ? this.#foldableBlocksIn(block.foldable.childBox) : []
  }

  #foldableBlocksIn(container: Element): Block[] {
    return Array.from(container.children).flatMap((view) => {
      const block = this.#blockOfView.get(view)
      return block?.foldable ? [block] : []
    })
  }
}

function renderNonElement(node: Node): HTMLElement | null {
  if (isCData(node)) {
    const line = createElement("div", CLASS.line)
    appendCData(line, node.data)
    return line
  }
  if (isText(node)) {
    const line = createElement("div", [CLASS.line, CLASS.textLine])
    appendEscaped(line, displayLines(node.data).map(escapeText).join("\n"), CLASS.text)
    return line
  }
  if (isComment(node)) {
    return createElement("div", [CLASS.line, CLASS.comment], commentMarkup(dedentLines(node.data).join("\n")))
  }
  if (isProcessingInstruction(node)) {
    return createElement("div", [CLASS.line, CLASS.processingInstruction], processingInstructionMarkup(node))
  }
  if (isDocumentType(node)) {
    return createElement("div", [CLASS.line, CLASS.processingInstruction], doctypeMarkup(node))
  }
  return null
}

/** Draws an element that fits on its opening line. */
function drawLeaf(
  view: HTMLElement,
  openingLine: HTMLElement,
  element: Element,
  layout: Exclude<Layout, { kind: "block" }>,
): void {
  if (layout.kind === "verbatim") {
    view.classList.add(CLASS.verbatim)
    openingLine.title = VERBATIM_TITLE
    appendVerbatim(openingLine, element)
    return
  }
  const wrapAttributes = hasLongOpeningTag(element)
  if (layout.kind === "empty") {
    appendOpeningTag(openingLine, element, { selfClosing: true, wrapAttributes })
    return
  }
  appendOpeningTag(openingLine, element, { selfClosing: false, wrapAttributes })
  if (layout.isCData) {
    appendCData(openingLine, layout.text)
  } else {
    const escape = layout.isVerbatim ? escapeVerbatimText : escapeText
    appendEscaped(openingLine, escape(layout.text), CLASS.text)
  }
  appendClosingTag(openingLine, element)
}

/** Draws the parts of an element whose children go on their own lines. It starts folded. */
function appendFoldableParts(
  view: HTMLElement,
  openingLine: HTMLElement,
  element: Element,
  children: readonly Node[],
  depth: number,
): FoldableParts {
  view.classList.add(CLASS.folded)
  openingLine.appendChild(createElement("span", CLASS.foldToggle)).title = FOLD_TOGGLE_TITLE
  appendOpeningTag(openingLine, element, { selfClosing: false, wrapAttributes: hasLongOpeningTag(element) })
  appendSpan(openingLine, "…", CLASS.foldedMore).title = foldedSummary(children)
  appendClosingTag(openingLine.appendChild(createElement("span", CLASS.foldedClosingTag)), element)
  const childBox = view.appendChild(createElement("div", [CLASS.children, guideClass(depth)]))
  const closingLine = view.appendChild(createElement("div", [CLASS.line, CLASS.closingLine]))
  appendClosingTag(closingLine, element)
  return { childBox, closingLine, childrenDrawn: false }
}

/** Tooltip of the `…` shown in place of folded children, for example "3 child elements (click to unfold)". */
function foldedSummary(children: readonly Node[]): string {
  const elements = children.filter(isElement).length
  const others = children.length - elements
  const otherNodes = others ? `, ${pluralize(others, "other node")}` : ""
  return `${pluralize(elements, "child element")}${otherNodes} (click to unfold)`
}
