import type { SearchMatch } from "../../language/find"
import { CLASS } from "../classes"
import type { Component } from "../component"
import { createElement } from "../dom"
import { shownLines } from "../tree/shown-lines"
import type { TreeView } from "../tree/tree-view"

/** Marks closer together than this share one mark, in percent of the strip's height. */
const MARK_STEP = 0.25

/** A mark of the strip: where it is and the match it goes to. */
interface Mark {
  /** How far down the strip it is, in percent. */
  readonly top: number
  /** The match's place in the list of matches. */
  readonly index: number
  /** The match's line in the formatted file. */
  readonly line: number
}

/**
 * A strip next to the scrollbar with a mark for every search match. Clicking a mark goes to
 * its match.
 *
 * @remarks
 * Marks are placed by counting lines rather than by where the browser lays lines out, because
 * it only lays out the lines near the screen. A match inside a folded entry sits on the
 * entry's line. The marks move when the tree changes height, such as after folding.
 *
 * @typeParam N - The type of the nodes.
 */
export class SearchMarks<N extends object> implements Component {
  readonly element = createElement("div", [CLASS.searchMarks, CLASS.formattedOnly])

  readonly #tree: TreeView<N>
  #matches: readonly SearchMatch<N>[] = []
  #current = -1
  #frame = 0

  /**
   * Creates the strip. It is empty until {@link SearchMarks.show} is called.
   *
   * @param tree - The tree the matches are in.
   * @param onChoose - Called with the place of the match whose mark was clicked.
   */
  constructor(tree: TreeView<N>, onChoose: (index: number) => void) {
    this.#tree = tree
    this.element.ariaHidden = "true"
    this.element.hidden = true
    const update = (): void => {
      if (this.#matches.length > 0) this.#scheduleRender()
    }
    new ResizeObserver(update).observe(tree.element)
    window.addEventListener("resize", update, { passive: true })
    this.element.addEventListener("click", (event) => {
      const mark = event.target instanceof HTMLElement ? event.target.closest(`.${CLASS.searchMark}`) : null
      const index = mark instanceof HTMLElement ? Number(mark.dataset["index"]) : NaN
      if (Number.isInteger(index)) onChoose(index)
    })
  }

  /**
   * Shows the marks of a search in the next animation frame.
   *
   * @param matches - The matches, in the order of the file.
   * @param current - The place of the current match, or -1 for none.
   */
  show(matches: readonly SearchMatch<N>[], current: number): void {
    this.#matches = matches
    this.#current = current
    this.#scheduleRender()
  }

  /** Draws the marks again in the next animation frame, once however often it is asked. */
  #scheduleRender(): void {
    if (this.#frame) return
    this.#frame = requestAnimationFrame(() => {
      this.#frame = 0
      this.#render()
    })
  }

  /**
   * Draws a mark for each place on the strip that has matches, and one for the current match.
   * Without a scrollbar there is no strip, because every line is in view.
   */
  #render(): void {
    const page = document.documentElement
    const marks = page.scrollHeight > page.clientHeight ? this.#marks() : []
    const byStep = new Map<number, Mark>()
    for (const mark of marks) {
      const step = Math.round(mark.top / MARK_STEP)
      if (!byStep.has(step)) byStep.set(step, mark)
    }
    const elements = [...byStep.values()].map((mark) => this.#createMark(mark, false))
    const current = marks.find((mark) => mark.index === this.#current)
    if (current) elements.push(this.#createMark(current, true))
    this.element.replaceChildren(...elements)
    this.element.hidden = elements.length === 0
    if (!this.element.hidden) this.#fitHeight()
  }

  /** Makes the strip reach from the toolbar it hangs under down to the status bar. */
  #fitHeight(): void {
    const statusHeight = parseFloat(getComputedStyle(this.element).getPropertyValue("--status-height")) || 0
    const height = document.documentElement.clientHeight - this.element.getBoundingClientRect().top - statusHeight
    this.element.style.height = `${String(Math.max(0, Math.round(height)))}px`
  }

  /**
   * Finds where the mark of each match goes.
   *
   * @returns The marks, from top to bottom.
   */
  #marks(): Mark[] {
    const { lineNumbers } = this.#tree
    const matches = this.#matches
      .map((match, index) => ({ index, line: this.#lineOf(match) }))
      .sort((a, b) => a.line - b.line)
    const shown = shownLines(
      matches.map(({ line }) => line),
      this.#tree.shownFolds(),
      lineNumbers.count,
    )
    return matches.map(({ index, line }, i) => ({
      top: (((shown.lines[i] ?? 1) - 0.5) / Math.max(1, shown.count)) * 100,
      index,
      line,
    }))
  }

  /**
   * Returns the line of a match in the formatted file.
   *
   * @param match - The match.
   * @returns Its line, or the line of the nearest entry around it that has one.
   */
  #lineOf({ node, isClosingLine }: SearchMatch<N>): number {
    const { start, closingLine } = this.#tree.lineNumbers
    const closing = isClosingLine ? closingLine.get(node) : undefined
    if (closing !== undefined) return closing
    for (let current: N | null = node; current; current = this.#tree.syntax.parentOf(current)) {
      const line = start.get(current)
      if (line !== undefined) return line
    }
    return 1
  }

  /**
   * Creates the element of a mark.
   *
   * @param mark - The mark.
   * @param isCurrent - Whether it marks the current match.
   * @returns The element.
   */
  #createMark({ top, index, line }: Mark, isCurrent: boolean): HTMLElement {
    const element = createElement("div", isCurrent ? [CLASS.searchMark, CLASS.searchMarkCurrent] : CLASS.searchMark)
    element.style.top = `${top.toFixed(2)}%`
    element.dataset["index"] = String(index)
    element.title = `Line ${line.toLocaleString("en-US")}`
    return element
  }
}
