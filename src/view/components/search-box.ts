import type { Settings } from "../../settings"
import { findMatches } from "../../xml/find"
import type { LayoutPolicy } from "../../xml/layout"
import { CLASS, HIGHLIGHT } from "../classes"
import type { Component } from "../component"
import { createButton, createElement } from "../dom"
import { createIcon } from "../icons"
import { arriveAt } from "../motion"
import { findTextRanges } from "../tree/text-ranges"
import type { TreeView } from "../tree/tree-view"

const INPUT_TITLE =
  "Find tags, attributes and text, also in folded parts (Ctrl+F · Enter: next · Shift+Enter: previous)"

/** Which way to move through the matches. */
export type SearchDirection = 1 | -1

/** What the search box needs. */
export interface SearchBoxOptions {
  /** The view to search in. */
  readonly tree: TreeView
  /** The top-level nodes of the document. */
  readonly topLevel: ReadonlySet<Node>
  /** The layout of the view, which decides what is drawn on one line. */
  readonly layout: LayoutPolicy
  readonly settings: Pick<Settings, "searchDelayMs" | "maxSearchHighlights">
}

/**
 * The search box of the toolbar.
 *
 * @remarks
 * The browser's own Ctrl+F cannot find text in folded parts, because their children are
 * not drawn yet. So matches are looked up in the XML itself, and each one is unfolded and
 * drawn when it is visited. Hits are marked with the CSS Custom Highlight API, which
 * highlights ranges of text without changing the elements of the view.
 */
export class SearchBox implements Component {
  readonly element = createElement("span", [CLASS.search, CLASS.formattedOnly])

  readonly #options: SearchBoxOptions
  readonly #input = createElement("input", CLASS.searchInput)
  readonly #counter = createElement("span", CLASS.searchCounter)
  #query = ""
  #matches: Node[] = []
  #index = -1
  #currentLine: HTMLElement | null = null
  #timer: ReturnType<typeof setTimeout> | undefined

  /**
   * Creates the search box.
   *
   * @param options - The view, the document and the settings.
   */
  constructor(options: SearchBoxOptions) {
    this.#options = options
    this.#input.type = "search"
    this.#input.placeholder = "Search"
    this.#input.spellcheck = false
    this.#input.title = INPUT_TITLE
    this.#input.setAttribute("aria-label", "Search tags, attributes and text")
    this.#counter.setAttribute("aria-live", "polite")
    this.element.append(
      createIcon("search"),
      this.#input,
      this.#counter,
      createButton({
        label: "Previous match",
        action: "search-previous",
        title: "Previous match (Shift+Enter)",
        icon: "chevronUp",
        iconOnly: true,
        onClick: () => {
          this.step(-1)
        },
      }),
      createButton({
        label: "Next match",
        action: "search-next",
        title: "Next match (Enter)",
        icon: "chevronDown",
        iconOnly: true,
        onClick: () => {
          this.step(1)
        },
      }),
    )
    this.#input.addEventListener("input", () => {
      clearTimeout(this.#timer)
      this.#timer = setTimeout(() => {
        this.#run(this.#input.value)
      }, options.settings.searchDelayMs)
    })
    this.#input.addEventListener("keydown", (event) => {
      this.#onKeyDown(event)
    })
  }

  /** Moves the keyboard focus into the search box and selects its text. */
  focus(): void {
    this.#input.focus()
    this.#input.select()
  }

  /**
   * Goes to the next or the previous match, wrapping around at the ends.
   *
   * @param direction - 1 for the next match, -1 for the previous one.
   */
  step(direction: SearchDirection): void {
    const count = this.#matches.length
    if (count === 0) return
    this.#index = (this.#index + direction + count) % count
    const match = this.#matches[this.#index]
    this.#showCurrent(match ? this.#options.tree.reveal(match) : null)
  }

  /**
   * Handles Enter (search, or go to the next match) and Escape (clear) in the input.
   *
   * @param event - The key press.
   */
  #onKeyDown(event: KeyboardEvent): void {
    if (event.key === "Enter") {
      event.preventDefault()
      if (normalizeQuery(this.#input.value) === this.#query) this.step(event.shiftKey ? -1 : 1)
      else this.#run(this.#input.value)
    } else if (event.key === "Escape") {
      this.#input.value = ""
      this.#run("")
      this.#input.blur()
    }
  }

  /**
   * Searches and goes to the first match.
   *
   * @param value - The text in the input.
   */
  #run(value: string): void {
    clearTimeout(this.#timer)
    const { topLevel, layout } = this.#options
    this.#query = normalizeQuery(value)
    this.#matches = this.#query ? findMatches(topLevel, this.#query, layout) : []
    this.#index = -1
    if (this.#matches.length > 0) this.step(1)
    else this.#showCurrent(null)
  }

  /**
   * Marks the line of the current match, scrolls to it and updates the counter and highlights.
   *
   * @param line - The line of the current match, or null if there is none.
   */
  #showCurrent(line: HTMLElement | null): void {
    this.#currentLine?.classList.remove(CLASS.currentMatch)
    this.#currentLine = line
    if (line) {
      line.classList.add(CLASS.currentMatch)
      arriveAt(line, "--glow-match")
    }
    this.#counter.textContent = this.#counterText()
    this.element.classList.toggle(CLASS.searchNoMatch, this.#query !== "" && this.#matches.length === 0)
    this.#highlight()
  }

  /**
   * Returns what the counter shows.
   *
   * @returns For example "3 of 14", "No matches", or nothing without a query.
   */
  #counterText(): string {
    if (!this.#query) return ""
    if (this.#matches.length === 0) return "No matches"
    return `${this.#index + 1} of ${this.#matches.length}`
  }

  /** Highlights every hit that is drawn, and the hits on the current line more strongly. */
  #highlight(): void {
    CSS.highlights.delete(HIGHLIGHT.hit)
    CSS.highlights.delete(HIGHLIGHT.currentHit)
    if (!this.#query) return
    const limit = this.#options.settings.maxSearchHighlights
    const hits = findTextRanges(this.#options.tree.element, this.#query, limit)
    CSS.highlights.set(HIGHLIGHT.hit, new Highlight(...hits))
    if (this.#currentLine) {
      const currentHits = findTextRanges(this.#currentLine, this.#query, limit)
      CSS.highlights.set(HIGHLIGHT.currentHit, new Highlight(...currentHits))
    }
  }
}

/**
 * Normalizes a query: search ignores case and surrounding spaces.
 *
 * @param value - The text in the input.
 * @returns The query.
 */
function normalizeQuery(value: string): string {
  return value.trim().toLowerCase()
}
