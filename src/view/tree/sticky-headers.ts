import type { Settings } from "../../settings"
import { CLASS } from "../classes"
import type { Component } from "../component"
import { createElement } from "../dom"
import { type Block, FoldableBlock } from "./block"
import { DomTokenSink } from "./dom-token-sink"
import type { TreeView } from "./tree-view"

/**
 * The first lines of the entries around the top of the window, such as XML opening tags,
 * pinned under the toolbar.
 *
 * @remarks
 * In a long entry the first line scrolls away while its children are still in view, and
 * the indent guides alone do not say whose children they are. These lines keep the first
 * lines in sight, at the same place and with the same numbers as in the tree. Clicking one
 * goes to its entry, hovering one lights up the entry like hovering its line.
 *
 * The element hangs under the toolbar, so it follows the toolbar's height and takes no room
 * on the page.
 *
 * @typeParam N - The type of the nodes.
 */
export class StickyHeaders<N extends object> implements Component {
  readonly element = createElement("div", [CLASS.stickyHeaders, CLASS.formattedOnly])

  readonly #tree: TreeView<N>
  readonly #toolbar: HTMLElement
  readonly #maxLines: number
  #blocks: readonly FoldableBlock<N>[] = []
  #frame = 0

  /**
   * Creates the headers. They follow the tree from then on.
   *
   * @param tree - The tree whose elements they show.
   * @param toolbar - The toolbar they hang under, which is where their element goes.
   * @param settings - How many lines there are at most.
   */
  constructor(tree: TreeView<N>, toolbar: HTMLElement, settings: Pick<Settings, "stickyHeaderLines">) {
    this.#tree = tree
    this.#toolbar = toolbar
    this.#maxLines = settings.stickyHeaderLines
    const update = (): void => {
      this.#scheduleUpdate()
    }
    window.addEventListener("scroll", update, { passive: true })
    window.addEventListener("resize", update, { passive: true })
    new ResizeObserver(update).observe(tree.element)
    // Children unfolded off screen are drawn when their chunk comes into view
    tree.element.addEventListener("contentvisibilityautostatechange", update)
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
  #enclosingBlocks(edge: number, lineHeight: number): FoldableBlock<N>[] {
    const block: Block<N> | null = this.#tree.blockAt(lineAt(this.#tree.element, edge + 1))
    if (!block) return []
    return block.path.filter(
      (candidate): candidate is FoldableBlock<N> =>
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
      this.#tree.syntax.writeLine(block.node, new DomTokenSink(tag, { oneLine: true }))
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
  #blockAt(target: EventTarget | null): FoldableBlock<N> | null {
    if (!(target instanceof Element)) return null
    const line = target.closest(`.${CLASS.stickyLine}`)
    return line ? (this.#blocks[Array.prototype.indexOf.call(this.element.children, line)] ?? null) : null
  }
}

/**
 * Returns the line of the tree at a height of the window.
 *
 * @remarks
 * Walks down from the tree to the line, looking among the children at each level with a
 * binary search, so it only reads the boxes on the way. Hit testing with
 * `document.elementsFromPoint` visits every box drawn, which takes tens of milliseconds in
 * files with tens of thousands of lines.
 *
 * @param tree - The element of the tree.
 * @param y - The height, in pixels from the top of the window.
 * @returns The line, or null if there is none at that height.
 */
function lineAt(tree: Element, y: number): Element | null {
  let found = childAt(tree, y)
  while (found && !found.classList.contains(CLASS.line)) found = childAt(found, y)
  return found
}

/**
 * Returns the child of an element at a height of the window.
 *
 * @param parent - The element, whose children are drawn one below the other.
 * @param y - The height, in pixels from the top of the window.
 * @returns The child, or null if none is at that height.
 */
function childAt(parent: Element, y: number): Element | null {
  const isAt = (box: DOMRect): boolean => box.top <= y && y < box.bottom
  let low = 0
  let high = parent.children.length - 1
  while (low <= high) {
    const middle = (low + high) >> 1
    const child = parent.children.item(middle)
    if (!child) return null
    const box = child.getBoundingClientRect()
    // A hidden child, such as the children of a folded block, has no box to compare with
    if (box.height === 0) return [...parent.children].find((other) => isAt(other.getBoundingClientRect())) ?? null
    if (y < box.top) high = middle - 1
    else if (y >= box.bottom) low = middle + 1
    else return child
  }
  return null
}
