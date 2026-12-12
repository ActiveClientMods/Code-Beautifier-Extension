import { CLASS } from "../classes";
import { createElement } from "../dom";
import type { FoldableBlock } from "./block";
import { getLog } from "../../log/logging";
import { roundedMs } from "../../log/timing";

/** The logger of what is drawn later. */
const log = getLog("view", "lazy");

/** The event the tree sends when lines were written later. Its detail lists their views. */
export const WRITTEN_EVENT = "xb-written";

/**
 * Draws what is far off screen later: once it comes near the screen, or when the browser has
 * nothing else to do.
 *
 * @remarks
 * It follows which chunks the browser skips for being off screen. Two things wait:
 *
 * - The children of a block unfolded in such a chunk. A placeholder of about their height
 *   holds their place, so Expand all on a large file only draws what is near the screen.
 * - The text of the lines of entries far down a long list. Their elements and line numbers are
 *   there from the start, so the tree and its blocks are complete, but their text is written
 *   later. So a file with thousands of entries in a row opens without writing them all.
 *
 * The page stays responsive while the rest is drawn in small steps.
 *
 * @typeParam N - The type of the nodes.
 */
export class LazyDrawing<N extends object> {
  readonly #tree: HTMLElement;
  readonly #signal: AbortSignal | undefined;
  readonly #skipped = new WeakSet<Element>();
  readonly #blockOfPlaceholder = new WeakMap<Element, FoldableBlock<N>>();
  /** Writes the lines of a view not written yet, in the order they were drawn. */
  readonly #unwritten = new Map<Element, () => void>();
  #queue: FoldableBlock<N>[] = [];
  #next = 0;
  #isScheduled = false;
  /** Writes the lines under the screen as it scrolls, while there are lines not written. */
  readonly #onScroll = (): void => {
    this.#writeOnScreen();
  };

  /**
   * Starts following the chunks of a tree.
   *
   * @param tree - The element of the tree.
   * @param signal - Stops drawing and listening to the window when the tree is closed.
   */
  constructor(tree: HTMLElement, signal?: AbortSignal) {
    this.#tree = tree;
    this.#signal = signal;
    tree.addEventListener("contentvisibilityautostatechange", (event) => {
      if (!(event instanceof ContentVisibilityAutoStateChangeEvent) || !(event.target instanceof Element)) return;
      const chunk = event.target;
      if (event.skipped) {
        this.#skipped.add(chunk);
        return;
      }
      this.#skipped.delete(chunk);
      const written = Array.from(chunk.querySelectorAll(`.${CLASS.unwritten}`)).filter((view) => this.#write(view));
      this.#announce(written);
      for (const placeholder of chunk.querySelectorAll(`.${CLASS.placeholder}`)) {
        if (placeholder.closest(`.${CLASS.chunk}`) === chunk) this.#blockOfPlaceholder.get(placeholder)?.drawPending();
      }
    });
  }

  /**
   * Leaves the lines of a view empty and writes them later.
   *
   * @param view - The view, a block's `div` or a line, with its lines but not their text.
   * @param write - Writes the text of its lines.
   */
  writeLater(view: Element, write: () => void): void {
    view.classList.add(CLASS.unwritten);
    if (this.#unwritten.size === 0) addEventListener("scroll", this.#onScroll, { passive: true, signal: this.#signal });
    this.#unwritten.set(view, write);
    this.#schedule();
  }

  /**
   * Writes the lines of a view now if they are not written yet, for anything that reads them.
   *
   * @param view - The view.
   */
  writeNow(view: Element): void {
    if (this.#write(view)) this.#announce([view]);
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
      if (this.#skipped.has(chunk)) return false;
    }
    return true;
  }

  /**
   * Puts a placeholder in place of a block's children and draws them later.
   *
   * @param block - The block, unfolded but with its children not drawn.
   * @param lines - About how many lines the children take.
   */
  hold(block: FoldableBlock<N>, lines: number): void {
    const placeholder = block.childBox.appendChild(createElement("div", CLASS.placeholder));
    placeholder.style.setProperty("--lines", String(lines));
    this.#blockOfPlaceholder.set(placeholder, block);
    this.#queue.push(block);
    this.#schedule();
  }

  /**
   * Passes on what is known about a chunk to the chunk that replaces it.
   *
   * @param old - The chunk replaced.
   * @param chunk - The new chunk.
   */
  replace(old: Element, chunk: Element): void {
    if (this.#skipped.has(old)) this.#skipped.add(chunk);
  }

  /**
   * Draws waiting lines and blocks the next time the browser is idle, as many as fit in that
   * time, lines first.
   */
  #schedule(): void {
    if (this.#isScheduled) return;
    this.#isScheduled = true;
    requestIdleCallback((deadline) => {
      this.#isScheduled = false;
      if (this.#signal?.aborted) return;
      const started = performance.now();
      const drawnBefore = this.#next;
      const written: Element[] = [];
      for (const view of this.#unwritten.keys()) {
        if (deadline.timeRemaining() <= 1) break;
        if (this.#write(view)) written.push(view);
      }
      this.#announce(written);
      while (this.#next < this.#queue.length && deadline.timeRemaining() > 1) this.#queue[this.#next++]?.drawPending();
      log.trace("Drew in the background in {ms} ms", {
        ms: roundedMs(performance.now() - started),
        written: written.length,
        drawn: this.#next - drawnBefore,
        waiting: this.#unwritten.size + this.#queue.length - this.#next,
      });
      if (this.#unwritten.size > 0 || this.#next < this.#queue.length) {
        this.#schedule();
        return;
      }
      this.#queue = [];
      this.#next = 0;
    });
  }

  /**
   * Writes the lines of the chunks on screen, found at every tenth of its height. Points that
   * fall on the toolbar, the pinned tags or the status bar find no chunk.
   *
   * @remarks
   * Scroll events come just before the browser draws the next frame, so after a jump far down
   * the lines show their text in the first frame. Otherwise they would stay empty until the
   * browser reports that their chunk is no longer skipped, which comes a frame or two later.
   */
  #writeOnScreen(): void {
    const started = performance.now();
    const x = this.#tree.getBoundingClientRect().left + 1;
    const written: Element[] = [];
    for (let share = 0.05; share < 1; share += 0.1) {
      const chunk = document.elementFromPoint(x, share * innerHeight)?.closest(`.${CLASS.chunk}`);
      if (!chunk) continue;
      for (const view of chunk.querySelectorAll(`.${CLASS.unwritten}`)) if (this.#write(view)) written.push(view);
    }
    this.#announce(written);
    if (written.length > 0) {
      log.trace("Wrote the lines on screen in {ms} ms", {
        ms: roundedMs(performance.now() - started),
        written: written.length,
      });
    }
  }

  /**
   * Writes the lines of a view if they are not written yet.
   *
   * @param view - The view.
   * @returns Whether it wrote them.
   */
  #write(view: Element): boolean {
    const write = this.#unwritten.get(view);
    if (!write) return false;
    this.#unwritten.delete(view);
    view.classList.remove(CLASS.unwritten);
    if (this.#unwritten.size === 0) removeEventListener("scroll", this.#onScroll);
    write();
    return true;
  }

  /**
   * Tells the tree's listeners which views were just written, such as the search, which
   * highlights the hits in them.
   *
   * @param views - The views.
   */
  #announce(views: readonly Element[]): void {
    if (views.length > 0) this.#tree.dispatchEvent(new CustomEvent(WRITTEN_EVENT, { detail: views }));
  }
}
