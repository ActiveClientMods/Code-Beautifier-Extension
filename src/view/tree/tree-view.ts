import type { ParseError } from "../../document/parse-error"
import type { XmlDocument } from "../../document/xml-document"
import { ancestorsOf } from "../../xml/nodes"
import { XmlWriter } from "../../xml/xml-writer"
import { CLASS } from "../classes"
import type { Component } from "../component"
import { createElement } from "../dom"
import { arriveAt, revealIn } from "../motion"
import { Observable } from "../observable"
import { type Block, FoldableBlock } from "./block"
import { DomTokenSink } from "./dom-token-sink"
import { expandLongValue } from "./long-values"
import { type RenderOptions, setLineNumber, TreeRenderer } from "./tree-renderer"

const UNSURE_TITLE = "The browser stopped reading near here, so this closing tag may be missing from the file"

/**
 * The beautified, foldable view of a document.
 *
 * @remarks
 * It handles every click and hover inside it: arrows and `…` badges fold, badges of shortened
 * values show the rest, and a click on a tag selects its element. The hovered and the selected block are {@link Observable} values,
 * so other parts of the page, like the status bar, can follow them.
 */
export class TreeView implements Component {
  readonly element: HTMLElement = createElement("div", CLASS.tree)
  /** The block under the mouse pointer. */
  readonly hovered = new Observable<Block | null>(null)
  /** The block that was clicked last. */
  readonly selected = new Observable<Block | null>(null)

  readonly #topLevel: ReadonlySet<Node>
  readonly #renderer: TreeRenderer
  readonly #topBlocks: readonly Block[]

  /**
   * Draws a document. Every element starts folded.
   *
   * @param xml - The document.
   * @param options - The layout, which values are shortened, and the line numbers.
   */
  constructor(xml: XmlDocument, options: RenderOptions) {
    this.#topLevel = xml.topLevel
    this.#renderer = new TreeRenderer(options)
    this.element.style.setProperty("--line-number-width", `${String(options.lineNumbers.count).length.toString()}ch`)
    if (xml.declaration) {
      const line = this.element.appendChild(createElement("div", CLASS.line))
      setLineNumber(line, 1)
      new XmlWriter(new DomTokenSink(line)).declaration(xml.declaration)
    }
    this.#topBlocks = this.#renderer.drawNodes(xml.nodes, this.element, null)

    this.element.addEventListener("click", (event) => {
      this.#onClick(event)
    })
    this.element.addEventListener("mouseover", (event) => {
      this.hovered.set(this.blockAt(event.target))
    })
    this.element.addEventListener("mouseleave", () => {
      this.hovered.set(null)
    })
    this.hovered.subscribe((block, previous) => {
      previous?.view.classList.remove(CLASS.hovered)
      hoverScopeOf(previous)?.view.classList.remove(CLASS.hoverScope)
      block?.view.classList.add(CLASS.hovered)
      hoverScopeOf(block)?.view.classList.add(CLASS.hoverScope)
    })
    this.selected.subscribe((block, previous) => {
      previous?.view.classList.remove(CLASS.selected)
      block?.view.classList.add(CLASS.selected)
    })
  }

  /**
   * Returns the block that contains a DOM node of the view.
   *
   * @param target - Usually the target of a mouse event.
   * @returns The innermost block around it, or null if there is none.
   */
  blockAt(target: EventTarget | null): Block | null {
    if (!(target instanceof Element)) return null
    const view = target.closest(`.${CLASS.element}`)
    return view ? (this.#renderer.blockOfView(view) ?? null) : null
  }

  /**
   * Shows a number of levels: blocks above that level are unfolded, the rest folded.
   *
   * @param level - How many levels are shown. 0 folds everything, `Infinity` unfolds everything.
   */
  showLevels(level: number): void {
    const show = (block: FoldableBlock, depth: number): void => {
      if (depth >= level) {
        block.setFolded(true, true)
        return
      }
      block.setFolded(false)
      for (const child of block.foldableChildren) show(child, depth + 1)
    }
    for (const block of this.#foldableTopBlocks) show(block, 0)
  }

  /**
   * Unfolds one whole level after the other, as long as no more than about `budget` lines
   * become visible. The top level is always unfolded.
   *
   * @param budget - About how many lines may be shown.
   */
  unfoldWithinBudget(budget: number): void {
    let level = this.#foldableTopBlocks
    let remaining = budget
    let isTopLevel = true
    while (level.length > 0) {
      const lines = level.reduce((sum, block) => sum + block.childNodes.length, 0)
      if (!isTopLevel && lines > remaining) return
      remaining -= lines
      isTopLevel = false
      for (const block of level) block.setFolded(false)
      level = level.flatMap((block) => block.foldableChildren)
    }
  }

  /**
   * Unfolds everything around an XML node and returns the line that shows it.
   *
   * @remarks
   * Nodes without a line of their own, such as text inside an element drawn on one line,
   * are shown on the opening line of their element.
   *
   * @param node - Any node of the document.
   * @returns The line, or null if the node is not shown.
   */
  reveal(node: Node): HTMLElement | null {
    for (const ancestor of ancestorsOf(node, this.#topLevel)) {
      const view = this.#renderer.viewOfNode(ancestor)
      const block = view && this.#renderer.blockOfView(view)
      if (!(block instanceof FoldableBlock)) break
      block.setFolded(false)
    }
    let current: Node | null = node
    while (current && !this.#renderer.viewOfNode(current)) current = current.parentNode
    const view = current && this.#renderer.viewOfNode(current)
    if (!view) return null
    return this.#renderer.blockOfView(view)?.openingLine ?? view
  }

  /**
   * Unfolds an element and everything around it and returns the line of its closing tag.
   *
   * @param element - An element of the document.
   * @returns The closing tag's line, or the element's only line if it is drawn on one.
   */
  revealClosingTag(element: Element): HTMLElement | null {
    const line = this.reveal(element)
    const view = this.#renderer.viewOfNode(element)
    const block = view && this.#renderer.blockOfView(view)
    if (!(block instanceof FoldableBlock)) return line
    block.setFolded(false)
    return block.closingLine
  }

  /**
   * Selects an element and goes to it: unfolds the way there, then scrolls its opening line
   * into view with a glow.
   *
   * @remarks
   * An element drawn inside another element's line, such as `<b>` in mixed content, selects
   * the element whose line it is on.
   *
   * @param element - An element of the document.
   */
  goTo(element: Element): void {
    this.reveal(element)
    let block: Block | undefined
    for (let node: Node | null = element; node && !block; node = node.parentNode) {
      const view = this.#renderer.viewOfNode(node)
      block = view && this.#renderer.blockOfView(view)
    }
    if (!block) return
    this.selected.set(block)
    this.scrollToBlock(block)
  }

  /**
   * Unfolds the blocks around a block, scrolls its opening line to the middle of the window
   * and lets the line glow.
   *
   * @param block - The block.
   */
  scrollToBlock(block: Block): void {
    for (const ancestor of block.ancestors) ancestor.setFolded(false)
    arriveAt(block.openingLine, "--glow-select")
  }

  /**
   * Shows where the browser stopped reading a broken file and returns the marker line.
   *
   * @remarks
   * The last branch is unfolded, so the end of what the browser read is visible. The
   * closing tags along it are marked as unsure, because the browser added them itself and
   * they may be missing from the file.
   *
   * @param error - Where and why reading stopped.
   * @returns The marker line.
   */
  markWhereReadingStopped(error: ParseError): HTMLElement {
    let box = this.element
    let block: Block | undefined = this.#foldableTopBlocks.at(-1)
    while (block instanceof FoldableBlock) {
      block.setFolded(false)
      block.view.classList.add(CLASS.unsure)
      block.closingLine.title = UNSURE_TITLE
      box = block.childBox
      const last = box.lastElementChild ? this.#renderer.blockOfView(box.lastElementChild) : undefined
      if (last && !(last instanceof FoldableBlock)) {
        last.view.classList.add(CLASS.unsure)
        last.view.title = UNSURE_TITLE
      }
      block = last
    }
    const where = error.position
      ? `. The error is at line ${error.position.line}, column ${error.position.column}.`
      : ""
    const text = `⚠ Last content the browser could read is above${where}`
    return box.appendChild(createElement("div", [CLASS.line, CLASS.readingStopped], text))
  }

  /**
   * The foldable blocks at the top level.
   *
   * @returns The blocks.
   */
  get #foldableTopBlocks(): FoldableBlock[] {
    return this.#topBlocks.filter((block) => block instanceof FoldableBlock)
  }

  /**
   * Folds or unfolds when an arrow or a `…` badge is clicked, shows the rest of a shortened
   * value when its badge is clicked, and selects an element when one of its tags is clicked.
   * Alt+click folds or unfolds everything inside too.
   *
   * @remarks
   * The `…` badge is only shown on folded elements, so a click on it always unfolds.
   *
   * @param event - The click.
   */
  #onClick(event: MouseEvent): void {
    const { target } = event
    const more = target instanceof Element ? target.closest(`.${CLASS.more}`) : null
    if (more) {
      expandLongValue(more)
      return
    }
    const block = this.blockAt(target)
    if (!block || !(target instanceof Element)) return
    if (block instanceof FoldableBlock && target.closest(`.${CLASS.foldToggle}, .${CLASS.foldedMore}`)) {
      const unfolding = block.isFolded
      block.setFolded(!unfolding, event.altKey)
      if (unfolding) revealIn(block.childBox, block.closingLine)
    } else if (target.closest(`.${CLASS.openingLine}, .${CLASS.closingLine}`)) {
      // A click that ends a text selection should not change the selected element.
      if (window.getSelection()?.isCollapsed !== true) return
      this.selected.set(this.selected.value === block ? null : block)
    }
  }
}

/**
 * Returns the element whose tags and guide light up while a block is hovered.
 *
 * @remarks
 * An element on one line has no guide and no closing line of its own. Its parent's light
 * stays on, so moving the pointer across mixed content does not make it flicker.
 *
 * @param block - The hovered block, or null.
 * @returns The block itself if it can fold, otherwise its parent.
 */
function hoverScopeOf(block: Block | null): FoldableBlock | null {
  if (!block) return null
  return block instanceof FoldableBlock ? block : block.parent
}
