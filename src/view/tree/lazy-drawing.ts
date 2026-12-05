import { CLASS } from "../classes"
import { createElement } from "../dom"
import type { FoldableBlock } from "./block"

/**
 * Draws the children of blocks unfolded far off screen later: once they come near the screen,
 * or when the browser has nothing else to do.
 *
 * @remarks
 * It follows which chunks the browser skips for being off screen. A block in such a chunk gets
 * a placeholder of about the height of its children instead of the children themselves. So
 * Expand all on a large file only draws what is near the screen at once, and the page stays
 * responsive while the rest is drawn in small steps.
 *
 * @typeParam N - The type of the nodes.
 */
export class LazyDrawing<N extends object> {
  readonly #skipped = new WeakSet<Element>()
  readonly #blockOfPlaceholder = new WeakMap<Element, FoldableBlock<N>>()
  #queue: FoldableBlock<N>[] = []
  #next = 0
  #isScheduled = false

  /**
   * Starts following the chunks of a tree.
   *
   * @param tree - The element of the tree.
   */
  constructor(tree: HTMLElement) {
    tree.addEventListener("contentvisibilityautostatechange", (event) => {
      if (!(event instanceof ContentVisibilityAutoStateChangeEvent) || !(event.target instanceof Element)) return
      const chunk = event.target
      if (event.skipped) {
        this.#skipped.add(chunk)
        return
      }
      this.#skipped.delete(chunk)
      for (const placeholder of chunk.querySelectorAll(`.${CLASS.placeholder}`)) {
        if (placeholder.closest(`.${CLASS.chunk}`) === chunk) this.#blockOfPlaceholder.get(placeholder)?.drawPending()
      }
    })
  }

  /**
   * Tells whether a block may be on screen soon.
   *
   * @param block - The block.
   * @returns False if a chunk it is in is skipped for being far off screen. A chunk the browser
   *   has not looked at yet counts as near.
   */
  isNearScreen(block: FoldableBlock<N>): boolean {
    for (
      let chunk = block.view.closest(`.${CLASS.chunk}`);
      chunk;
      chunk = chunk.parentElement?.closest(`.${CLASS.chunk}`) ?? null
    ) {
      if (this.#skipped.has(chunk)) return false
    }
    return true
  }

  /**
   * Puts a placeholder in place of a block's children and draws them later.
   *
   * @param block - The block, unfolded but with its children not drawn.
   * @param lines - About how many lines the children take.
   */
  hold(block: FoldableBlock<N>, lines: number): void {
    const placeholder = block.childBox.appendChild(createElement("div", CLASS.placeholder))
    placeholder.style.setProperty("--lines", String(lines))
    this.#blockOfPlaceholder.set(placeholder, block)
    this.#queue.push(block)
    this.#schedule()
  }

  /**
   * Passes on what is known about a chunk to the chunk that replaces it.
   *
   * @param old - The chunk replaced.
   * @param chunk - The new chunk.
   */
  replace(old: Element, chunk: Element): void {
    if (this.#skipped.has(old)) this.#skipped.add(chunk)
  }

  /** Draws waiting blocks the next time the browser is idle, as many as fit in that time. */
  #schedule(): void {
    if (this.#isScheduled) return
    this.#isScheduled = true
    requestIdleCallback((deadline) => {
      this.#isScheduled = false
      while (this.#next < this.#queue.length && deadline.timeRemaining() > 1) this.#queue[this.#next++]?.drawPending()
      if (this.#next < this.#queue.length) {
        this.#schedule()
        return
      }
      this.#queue = []
      this.#next = 0
    })
  }
}
