import type { Settings } from "../../settings"
import { CLASS } from "../classes"
import type { Component } from "../component"
import { createElement } from "../dom"
import { type Block, FoldableBlock } from "./block"
import { XmlWriter } from "../../xml/xml-writer"
import { DomTokenSink } from "./dom-token-sink"
import type { TreeView } from "./tree-view"

/** How far from the right edge of the tree the line at the top edge is looked up, in pixels. */
const PROBE_INSET = 24

/**
 * The opening tags of the elements around the top of the window, pinned under the toolbar.
 *
 * @remarks
 * In a long element the opening tag scrolls away while its children are still in view, and
 * the indent guides alone do not say whose children they are. These lines keep the opening
 * tags in sight, at the same place and with the same numbers as in the tree. Clicking one
 * goes to its element, hovering one lights up the element like hovering its tag.
 *
 * The element hangs under the toolbar, so it follows the toolbar's height and takes no room
 * on the page.
 */
export class StickyHeaders implements Component {
  readonly element = createElement("div", [CLASS.stickyHeaders, CLASS.formattedOnly])

  readonly #tree: TreeView
  readonly #toolbar: HTMLElement
  readonly #maxLines: number
  #blocks: readonly FoldableBlock[] = []
  #frame = 0

  /**
   * Creates the headers. They follow the tree from then on.
   *
   * @param tree - The tree whose elements they show.
   * @param toolbar - The toolbar they hang under, which is where their element goes.
   * @param settings - How many lines there are at most.
   */
  constructor(tree: TreeView, toolbar: HTMLElement, settings: Pick<Settings, "stickyHeaderLines">) {
    this.#tree = tree
    this.#toolbar = toolbar
    this.#maxLines = settings.stickyHeaderLines
    const update = (): void => {
      this.#scheduleUpdate()
    }
    window.addEventListener("scroll", update, { passive: true })
    window.addEventListener("resize", update, { passive: true })
    new ResizeObserver(update).observe(tree.element)
    this.element.addEventListener("click", (event) => {
      const block = this.#blockAt(event.target)
      if (!block) return
      tree.selected.set(block)
      tree.scrollToBlock(block)
    })
    this.element.addEventListener("mouseover", (event) => {
      tree.hovered.set(this.#blockAt(event.target))
    })
    this.element.addEventListener("mouseleave", () => {
      tree.hovered.set(null)
    })
  }

  /** Updates the headers in the next animation frame, once however often it is asked. */
  #scheduleUpdate(): void {
    if (this.#frame) return
    this.#frame = requestAnimationFrame(() => {
      this.#frame = 0
      this.#update()
    })
  }

  /**
   * Finds the elements whose opening tags are above the top edge of the window while their
   * content is still below it, and shows their opening tags.
   *
   * @remarks
   * The headers cover lines themselves, so the edge moves down by their height. A second
   * look from that edge settles which elements they show.
   */
  #update(): void {
    const top = this.#toolbar.getBoundingClientRect().bottom
    const lineHeight = parseFloat(getComputedStyle(this.#tree.element).lineHeight) || 20
    const first = this.#enclosingBlocks(top, lineHeight)
    const edge = top + Math.min(first.length, this.#maxLines) * lineHeight
    const shown = this.#enclosingBlocks(edge, lineHeight).slice(-this.#maxLines)
    if (shown.length === this.#blocks.length && shown.every((block, index) => block === this.#blocks[index])) return
    this.#blocks = shown
    this.#render()
  }

  /**
   * Returns the elements that started above a line of the window and go on below it.
   *
   * @param edge - The line, in pixels from the top of the window.
   * @param lineHeight - The height of a line. An opening tag counts as above the edge once more
   *   than half of its line is.
   * @returns The elements, outermost first.
   */
  #enclosingBlocks(edge: number, lineHeight: number): FoldableBlock[] {
    const treeBox = this.#tree.element.getBoundingClientRect()
    const x = Math.min(treeBox.right, document.documentElement.clientWidth) - PROBE_INSET
    const hit = document.elementsFromPoint(x, edge + 1).find((element) => this.#tree.element.contains(element))
    const block: Block | null = this.#tree.blockAt(hit ?? null)
    if (!block) return []
    return block.path.filter(
      (candidate): candidate is FoldableBlock =>
        candidate instanceof FoldableBlock && candidate.openingLine.getBoundingClientRect().top < edge - lineHeight / 2,
    )
  }

  /** Draws one line for each element shown. */
  #render(): void {
    const lines = this.#blocks.map((block) => {
      const line = createElement("div", [CLASS.line, CLASS.stickyLine])
      line.style.setProperty("--depth", String(block.depth))
      const number = block.openingLine.dataset["line"]
      if (number !== undefined) line.dataset["line"] = number
      const tag = line.appendChild(createElement("span", CLASS.stickyTag))
      new XmlWriter(new DomTokenSink(tag)).openingTag(block.element, { selfClosing: false, wrapAttributes: false })
      return line
    })
    const width = this.#tree.element.style.getPropertyValue("--line-number-width")
    this.element.style.setProperty("--line-number-width", width)
    this.element.replaceChildren(...lines)
  }

  /**
   * Returns the element a header stands for.
   *
   * @param target - Usually the target of a mouse event.
   * @returns The block, or null if the target is not in a header.
   */
  #blockAt(target: EventTarget | null): FoldableBlock | null {
    if (!(target instanceof Element)) return null
    const line = target.closest(`.${CLASS.stickyLine}`)
    return line ? (this.#blocks[Array.prototype.indexOf.call(this.element.children, line)] ?? null) : null
  }
}
