import { m } from "../../paraglide/messages";
import type { SearchMatch } from "../../formats/core/find";
import { CLASS } from "../classes";
import type { Component } from "../component";
import { createElement, observeResize } from "../dom";
import { type Fold, shownLines } from "../tree/shown-lines";
import type { TreeView } from "../tree/tree-view";

/** Marks closer together than this share one mark, in percent of the strip's height. */
const MARK_STEP = 0.25;

/** A mark of the strip: where it is and the match it goes to. */
interface Mark {
  /** How far down the strip it is, in percent. */
  readonly top: number;
  /** The match's place in the list of matches. */
  readonly index: number;
  /** The match's line in the formatted file. */
  readonly line: number;
}

/** The lines of a chunk the browser skips, and where its box is on the page. */
interface ChunkSpan {
  /** The place of its first line among the shown lines. */
  readonly first: number;
  /** How many shown lines it has. */
  readonly count: number;
  /** The top of its box, in pixels from the top of the page. */
  readonly top: number;
  /** The height of its box in pixels. */
  readonly height: number;
}

/**
 * A strip next to the scrollbar with a mark for every search match. Clicking a mark goes to
 * its match.
 *
 * @remarks
 * Marks sit where the lines are on the page, as the scrollbar sees it, so lines that wrap or
 * long values take their real room. The browser only lays out the chunks near the screen, so
 * in the others a mark is placed by counting lines within the chunk's box. A match inside a
 * folded entry sits on the entry's line. The marks move when the tree changes height, such as
 * after folding.
 *
 * @typeParam N - The type of the nodes.
 */
export class SearchMarks<N extends object> implements Component {
  readonly element = createElement("div", [CLASS.searchMarks, CLASS.formattedOnly]);

  readonly #tree: TreeView<N>;
  #matches: readonly SearchMatch<N>[] = [];
  #current = -1;
  #frame = 0;

  /**
   * Creates the strip. It is empty until {@link SearchMarks.show} is called.
   *
   * @param tree - The tree the matches are in.
   * @param onChoose - Called with the place of the match whose mark was clicked.
   * @param signal - Stops following the window and the tree when the view is closed.
   */
  constructor(tree: TreeView<N>, onChoose: (index: number) => void, signal?: AbortSignal) {
    this.#tree = tree;
    this.element.ariaHidden = "true";
    this.element.hidden = true;
    const update = (): void => {
      if (this.#matches.length > 0) this.#scheduleRender();
    };
    observeResize(tree.element, update, signal);
    // A chunk laid out for the first time takes its real height
    tree.element.addEventListener("contentvisibilityautostatechange", update);
    window.addEventListener("resize", update, { passive: true, signal });
    this.element.addEventListener("click", (event) => {
      const mark = event.target instanceof HTMLElement ? event.target.closest(`.${CLASS.searchMark}`) : null;
      const index = mark instanceof HTMLElement ? Number(mark.dataset["index"]) : NaN;
      if (Number.isInteger(index)) onChoose(index);
    });
  }

  /**
   * Shows the marks of a search in the next animation frame.
   *
   * @param matches - The matches, in the order of the file.
   * @param current - The place of the current match, or -1 for none.
   */
  show(matches: readonly SearchMatch<N>[], current: number): void {
    this.#matches = matches;
    this.#current = current;
    this.#scheduleRender();
  }

  /** Draws the marks again in the next animation frame, once however often it is asked. */
  #scheduleRender(): void {
    if (this.#frame) return;
    this.#frame = requestAnimationFrame(() => {
      this.#frame = 0;
      this.#render();
    });
  }

  /**
   * Draws a mark for each place on the strip that has matches, and one for the current match.
   * Without a scrollbar there is no strip, because every line is in view.
   */
  #render(): void {
    const page = document.documentElement;
    const marks = page.scrollHeight > page.clientHeight ? this.#marks() : [];
    const byStep = new Map<number, Mark>();
    for (const mark of marks) {
      const step = Math.round(mark.top / MARK_STEP);
      if (!byStep.has(step)) byStep.set(step, mark);
    }
    const elements = [...byStep.values()].map((mark) => this.#createMark(mark, false));
    const current = marks.find((mark) => mark.index === this.#current);
    if (current) elements.push(this.#createMark(current, true));
    this.element.replaceChildren(...elements);
    this.element.hidden = elements.length === 0;
    if (!this.element.hidden) this.#fitHeight();
  }

  /** Makes the strip reach from the toolbar it hangs under down to the status bar. */
  #fitHeight(): void {
    const statusHeight = parseFloat(getComputedStyle(this.element).getPropertyValue("--status-height")) || 0;
    const height = document.documentElement.clientHeight - this.element.getBoundingClientRect().top - statusHeight;
    this.element.style.height = `${String(Math.max(0, Math.round(height)))}px`;
  }

  /**
   * Finds where the mark of each match goes.
   *
   * @returns The marks, from top to bottom.
   */
  #marks(): Mark[] {
    const { lineNumbers } = this.#tree;
    const folds = this.#tree.shownFolds();
    const matches = this.#matches
      .map((match, index) => ({ match, index, line: this.#lineOf(match) }))
      .sort((a, b) => a.line - b.line);
    const shown = shownLines(
      matches.map(({ line }) => line),
      folds,
      lineNumbers.count,
    );
    const pageHeight = Math.max(1, document.documentElement.scrollHeight);
    const spans = new Map<Element, ChunkSpan | null>();
    return matches.map(({ match, index, line }, i) => {
      const shownLine = shown.lines[i] ?? 1;
      const element = this.#tree.shownLineOf(match.node, match.isClosingLine);
      const y = element ? this.#pageY(element, shownLine, (chunk) => this.#spanOf(chunk, folds, spans)) : null;
      const top = y === null ? ((shownLine - 0.5) / Math.max(1, shown.count)) * 100 : (y / pageHeight) * 100;
      return { top, index, line };
    });
  }

  /**
   * Returns how far down the page a line is.
   *
   * @remarks
   * A line in a chunk that the browser skips for being off screen is not laid out, and
   * measuring it would lay out the whole chunk. Its place is worked out from the chunk's box
   * instead, by counting lines. The scrollbar goes by the same box.
   *
   * @param line - The line, which is shown.
   * @param shownLine - Its place among the shown lines.
   * @param spanOf - Returns the lines and the box of a chunk.
   * @returns The distance from the top of the page in pixels, or null if it cannot be found.
   */
  #pageY(line: HTMLElement, shownLine: number, spanOf: (chunk: Element) => ChunkSpan | null): number | null {
    if (line.checkVisibility({ contentVisibilityAuto: true })) return line.getBoundingClientRect().top + window.scrollY;
    const chunk = skippedChunkOf(line);
    const span = chunk && spanOf(chunk);
    if (!span) return null;
    return span.top + ((shownLine - span.first) / span.count) * span.height;
  }

  /**
   * Returns the shown lines of a chunk and its box, once for each chunk while marks are drawn.
   *
   * @param chunk - The chunk.
   * @param folds - The folded entries that are shown.
   * @param spans - The chunks already looked at.
   * @returns The span, or null if the chunk has no numbered lines.
   */
  #spanOf(chunk: Element, folds: readonly Fold[], spans: Map<Element, ChunkSpan | null>): ChunkSpan | null {
    const known = spans.get(chunk);
    if (known !== undefined) return known;
    const numbered = chunk.querySelectorAll<HTMLElement>("[data-line]");
    const first = Number(numbered[0]?.dataset["line"]);
    const last = Number(numbered[numbered.length - 1]?.dataset["line"]);
    let span: ChunkSpan | null = null;
    if (Number.isInteger(first) && Number.isInteger(last)) {
      const [from = first, to = last] = shownLines([first, last], folds, this.#tree.lineNumbers.count).lines;
      const box = chunk.getBoundingClientRect();
      span = { first: from, count: Math.max(1, to - from + 1), top: box.top + window.scrollY, height: box.height };
    }
    spans.set(chunk, span);
    return span;
  }

  /**
   * Returns the line of a match in the formatted file.
   *
   * @param match - The match.
   * @returns Its line, or the line of the nearest entry around it that has one.
   */
  #lineOf({ node, isClosingLine }: SearchMatch<N>): number {
    const { start, closingLine } = this.#tree.lineNumbers;
    const closing = isClosingLine ? closingLine.get(node) : undefined;
    if (closing !== undefined) return closing;
    for (let current: N | null = node; current; current = this.#tree.syntax.parentOf(current)) {
      const line = start.get(current);
      if (line !== undefined) return line;
    }
    return 1;
  }

  /**
   * Creates the element of a mark.
   *
   * @param mark - The mark.
   * @param isCurrent - Whether it marks the current match.
   * @returns The element.
   */
  #createMark({ top, index, line }: Mark, isCurrent: boolean): HTMLElement {
    const element = createElement("div", isCurrent ? [CLASS.searchMark, CLASS.searchMarkCurrent] : CLASS.searchMark);
    element.style.top = `${top.toFixed(2)}%`;
    element.dataset["index"] = String(index);
    element.title = m.searchMarkTitle({ line });
    return element;
  }
}

/**
 * Returns the chunk whose content the browser skips around a line that is not laid out.
 *
 * @param line - The line.
 * @returns The outermost such chunk, whose own box is laid out, or null if there is none.
 */
function skippedChunkOf(line: Element): Element | null {
  const selector = `.${CLASS.chunk}`;
  for (let chunk = line.parentElement?.closest(selector); chunk; chunk = chunk.parentElement?.closest(selector)) {
    if (chunk.checkVisibility({ contentVisibilityAuto: true })) return chunk;
  }
  return null;
}
