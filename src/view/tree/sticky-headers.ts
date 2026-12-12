import type { Settings } from "../../settings/settings";
import { CLASS } from "../classes";
import type { Component } from "../component";
import { createElement, observeResize } from "../dom";
import { type Block, FoldableBlock } from "./block";
import { DomTokenSink } from "./dom-token-sink";
import { lineAt } from "./line-at";
import type { TreeView } from "./tree-view";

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
 * on the page. The tree's `--covered-top` says how far down the toolbar and these lines reach,
 * so lines that are scrolled to stop below them.
 *
 * @typeParam N - The type of the nodes.
 */
export class StickyHeaders<N extends object> implements Component {
  readonly element = createElement("div", [CLASS.stickyHeaders, CLASS.formattedOnly]);

  readonly #tree: TreeView<N>;
  readonly #toolbar: HTMLElement;
  readonly #maxLines: number;
  #blocks: readonly FoldableBlock<N>[] = [];
  /** The line drawn for each element shown, kept while it stays shown. */
  #lines = new Map<FoldableBlock<N>, HTMLElement>();
  /** How much of the top of the window the toolbar and these lines cover, as a CSS length. */
  #covered = "";
  #frame = 0;

  /**
   * Creates the headers. They follow the tree from then on.
   *
   * @param tree - The tree whose elements they show.
   * @param toolbar - The toolbar they hang under, which is where their element goes.
   * @param settings - How many lines there are at most.
   * @param signal - Stops following the window and the tree when the view is closed.
   */
  constructor(
    tree: TreeView<N>,
    toolbar: HTMLElement,
    settings: Pick<Settings, "stickyHeaderLines">,
    signal?: AbortSignal,
  ) {
    this.#tree = tree;
    this.#toolbar = toolbar;
    this.#maxLines = settings.stickyHeaderLines;
    const update = (): void => {
      this.#scheduleUpdate();
    };
    window.addEventListener("scroll", update, { passive: true, signal });
    window.addEventListener("resize", update, { passive: true, signal });
    observeResize(tree.element, update, signal);
    // Children unfolded off screen are drawn when their chunk comes into view
    tree.element.addEventListener("contentvisibilityautostatechange", update);
    this.element.addEventListener("click", (event) => {
      const block = this.#blockAt(event.target);
      if (!block) return;
      tree.selected.set(block);
      tree.scrollToBlock(block);
    });
    this.element.addEventListener("mouseover", (event) => {
      tree.hovered.set(this.#blockAt(event.target));
    });
    this.element.addEventListener("mouseleave", () => {
      tree.hovered.set(null);
    });
  }

  /** Updates the headers in the next animation frame, once however often it is asked. */
  #scheduleUpdate(): void {
    if (this.#frame) return;
    this.#frame = requestAnimationFrame(() => {
      this.#frame = 0;
      this.#update();
    });
  }

  /**
   * Finds the elements whose opening tags have scrolled under the headers while their content
   * is still below them, and shows their opening tags.
   *
   * @remarks
   * The headers fill their places from the top, one line each. A place shows the next element
   * inside the one above it if that element's opening tag has reached the place and the line
   * just below the place still belongs to the element. So the headers depend only on where the
   * page is scrolled, and as closing tags come up, the innermost headers go away one by one.
   */
  #update(): void {
    const top = this.#toolbar.getBoundingClientRect().bottom;
    const lineHeight = parseFloat(getComputedStyle(this.#tree.element).lineHeight) || 20;
    const shown: FoldableBlock<N>[] = [];
    while (shown.length < this.#maxLines) {
      const place = top + shown.length * lineHeight;
      const next = this.#enclosingBlocks(place + lineHeight, place + lineHeight / 2)[shown.length];
      // Each place shows an element inside the one above it, not one in a document further down
      const above = shown.at(-1);
      if (!next || (above && next.parent !== above)) break;
      shown.push(next);
    }
    const covered = `${String(Math.round(top + shown.length * lineHeight))}px`;
    if (covered !== this.#covered) {
      this.#covered = covered;
      this.#tree.element.style.setProperty("--covered-top", covered);
    }
    if (shown.length === this.#blocks.length && shown.every((block, index) => block === this.#blocks[index])) return;
    this.#blocks = shown;
    this.#render();
  }

  /**
   * Returns the elements around a line of the window whose opening tags are above a height.
   *
   * @param y - The line, in pixels from the top of the window.
   * @param openedAbove - The height, in pixels from the top of the window. An opening tag counts
   *   as above it once its top is.
   * @returns The elements, outermost first.
   */
  #enclosingBlocks(y: number, openedAbove: number): FoldableBlock<N>[] {
    const block: Block<N> | null = this.#tree.blockAt(lineAt(this.#tree.element, y + 1));
    if (!block) return [];
    return block.path.filter(
      (candidate): candidate is FoldableBlock<N> =>
        candidate instanceof FoldableBlock && candidate.openingLine.getBoundingClientRect().top < openedAbove,
    );
  }

  /** Draws one line for each element shown, keeping the lines of elements still shown. */
  #render(): void {
    const lines = new Map(this.#blocks.map((block) => [block, this.#lines.get(block) ?? this.#createLine(block)]));
    this.#lines = lines;
    const width = this.#tree.element.style.getPropertyValue("--line-number-width");
    this.element.style.setProperty("--line-number-width", width);
    const wanted = [...lines.values()];
    const current = Array.from(this.element.children);
    const kept = current.filter((line, index) => line === wanted[index]).length;
    for (const line of current.slice(kept)) line.remove();
    this.element.append(...wanted.slice(kept));
  }

  /**
   * Draws the line of an element: its opening tag on one line, with its line number.
   *
   * @param block - The element.
   * @returns The line.
   */
  #createLine(block: FoldableBlock<N>): HTMLElement {
    const line = createElement("div", [CLASS.line, CLASS.stickyLine]);
    line.style.setProperty("--depth", String(block.depth));
    const number = block.openingLine.dataset["line"];
    if (number !== undefined) line.dataset["line"] = number;
    const tag = line.appendChild(createElement("span", CLASS.stickyTag));
    this.#tree.syntax.writeLine(block.node, new DomTokenSink(tag, { oneLine: true }));
    return line;
  }

  /**
   * Returns the element a header stands for.
   *
   * @param target - Usually the target of a mouse event.
   * @returns The block, or null if the target is not in a header.
   */
  #blockAt(target: EventTarget | null): FoldableBlock<N> | null {
    if (!(target instanceof Element)) return null;
    const line = target.closest(`.${CLASS.stickyLine}`);
    return line ? (this.#blocks[Array.prototype.indexOf.call(this.element.children, line)] ?? null) : null;
  }
}
