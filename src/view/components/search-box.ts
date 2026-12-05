import type { Settings } from "../../settings"
import { findMatches, lowerCaseKeepingLength, type SearchMatch } from "../../language/find"
import type { PathSyntax } from "../../language/syntax"
import { CLASS, HIGHLIGHT } from "../classes"
import type { Component } from "../component"
import { createButton, createElement } from "../dom"
import { createIcon } from "../icons"
import { arriveAt } from "../motion"
import { expandLongValue, hiddenTextOf } from "../tree/long-values"
import { findTextRanges } from "../tree/text-ranges"
import type { TreeView } from "../tree/tree-view"

/** The rest of a shortened value is shown for a match in it up to this many characters. */
const EXPAND_FOR_SEARCH_LIMIT = 50_000

/** Which way to move through the matches. */
export type SearchDirection = 1 | -1

/**
 * What the search box needs.
 *
 * @typeParam N - The type of the nodes.
 */
export interface SearchBoxOptions<N extends object> {
  /** The view to search in. Its syntax says how lines are written and paths are read. */
  readonly tree: TreeView<N>
  /** The top-level nodes of the file. */
  readonly nodes: readonly N[]
  readonly settings: Pick<Settings, "searchDelayMs" | "maxSearchHighlights">
}

/**
 * The search box of the toolbar. It also goes to an entry by its path.
 *
 * @remarks
 * Input the language reads as a path, such as `/orders/order[2]` in XML, goes to that entry
 * (see {@link PathSyntax}). A pasted path is gone to at once. A typed one only shows whether
 * it is found until Enter is pressed, so the page does not jump around while typing.
 * Everything else is a search.
 *
 * The browser's own Ctrl+F cannot find text in folded parts, because their children are
 * not drawn yet. So matches are looked up in the nodes themselves, and each one is unfolded
 * and drawn when it is visited. Hits are marked with the CSS Custom Highlight API, which
 * highlights ranges of text without changing the elements of the view.
 *
 * @typeParam N - The type of the nodes.
 */
export class SearchBox<N extends object> implements Component {
  readonly element = createElement("span", [CLASS.search, CLASS.formattedOnly])

  readonly #options: SearchBoxOptions<N>
  readonly #paths: PathSyntax<N>
  readonly #input = createElement("input", CLASS.searchInput)
  readonly #counter = createElement("span", CLASS.searchCounter)
  #query = ""
  /** The path in the input, or an empty string while it holds a search. */
  #path = ""
  #pathTarget: N | null = null
  #matches: SearchMatch<N>[] = []
  #index = -1
  #currentLine: HTMLElement | null = null
  #timer: ReturnType<typeof setTimeout> | undefined

  /**
   * Creates the search box.
   *
   * @param options - The view, the file and the settings.
   */
  constructor(options: SearchBoxOptions<N>) {
    this.#options = options
    const paths = options.tree.syntax.paths
    this.#paths = paths
    this.#input.type = "search"
    this.#input.placeholder = `Search or ${paths.hint}`
    this.#input.spellcheck = false
    this.#input.title =
      "Find text as it is shown, also in folded parts (Ctrl+F · Enter: next · Shift+Enter: previous). " +
      `Paste a path such as ${paths.example} to go there.`
    this.#input.setAttribute("aria-label", "Search, or go to a path")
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
    this.#input.addEventListener("input", (event) => {
      clearTimeout(this.#timer)
      const pasted = event instanceof InputEvent && event.inputType === "insertFromPaste"
      this.#timer = setTimeout(() => {
        this.#run(this.#input.value, pasted)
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
    const { tree } = this.#options
    if (!match) this.#showCurrent(null)
    else if (match.isClosingLine) this.#showCurrent(tree.revealClosingLine(match.node))
    else this.#showCurrent(tree.reveal(match.node))
  }

  /**
   * Handles Enter (search, go to the next match, or go to the path) and Escape (clear) in the input.
   *
   * @param event - The key press.
   */
  #onKeyDown(event: KeyboardEvent): void {
    if (event.key === "Enter") {
      event.preventDefault()
      const { value } = this.#input
      if (this.#paths.isPath(value)) this.#run(value, true)
      else if (normalizeQuery(value) === this.#query) this.step(event.shiftKey ? -1 : 1)
      else this.#run(value)
    } else if (event.key === "Escape") {
      this.#input.value = ""
      this.#run("")
      this.#input.blur()
    }
  }

  /**
   * Searches and goes to the first match, or looks up a path.
   *
   * @param value - The text in the input.
   * @param goToPath - Whether to go to the element if the input is a path that is found.
   */
  #run(value: string, goToPath = false): void {
    clearTimeout(this.#timer)
    const { nodes, tree } = this.#options
    const path = this.#paths.isPath(value) ? value.trim() : ""
    this.#path = path
    this.#pathTarget = path ? this.#paths.find(path) : null
    this.#query = path ? "" : normalizeQuery(value)
    this.#matches = this.#query ? findMatches(nodes, this.#query, tree.syntax) : []
    this.#index = -1
    if (this.#matches.length > 0) this.step(1)
    else this.#showCurrent(null)
    if (goToPath && this.#pathTarget) tree.goTo(this.#pathTarget)
  }

  /**
   * Marks the line of the current match, scrolls to it and updates the counter and highlights.
   *
   * @param line - The line of the current match, or null if there is none.
   */
  #showCurrent(line: HTMLElement | null): void {
    const previous = this.#currentLine
    previous?.classList.remove(CLASS.currentMatch)
    for (const badge of previous?.querySelectorAll(`.${CLASS.moreHasHit}`) ?? []) {
      badge.classList.remove(CLASS.moreHasHit)
    }
    this.#currentLine = line
    if (line) {
      line.classList.add(CLASS.currentMatch)
      this.#showHiddenHits(line)
    }
    this.#counter.textContent = this.#counterText()
    const notFound = this.#path ? !this.#pathTarget : this.#query !== "" && this.#matches.length === 0
    this.element.classList.toggle(CLASS.searchNoMatch, notFound)
    const currentHits = this.#highlight()
    if (line) arriveAt(line, "--glow-match", currentHits[0])
  }

  /**
   * Shows the rest of the shortened values on a line that hold the query, so the hit can be
   * highlighted. A rest too long to show marks its badge instead.
   *
   * @param line - The line of the current match.
   */
  #showHiddenHits(line: HTMLElement): void {
    const query = this.#query
    if (!query) return
    for (const badge of line.querySelectorAll(`.${CLASS.more}`)) {
      const hidden = hiddenTextOf(badge) ?? ""
      // A hit may start in the shown part and end in the hidden one.
      const shown = badge.previousElementSibling?.textContent ?? ""
      const shownEnd = query.length > 1 ? shown.slice(1 - query.length) : ""
      if (!lowerCaseKeepingLength(shownEnd + hidden).includes(query)) continue
      if (hidden.length <= EXPAND_FOR_SEARCH_LIMIT) expandLongValue(badge)
      else badge.classList.add(CLASS.moreHasHit)
    }
  }

  /**
   * Returns what the counter shows.
   *
   * @returns For example "3 of 14", "No matches", "Found" for a path, or nothing without a query.
   */
  #counterText(): string {
    if (this.#path) return this.#pathTarget ? "Found" : "Not found"
    if (!this.#query) return ""
    if (this.#matches.length === 0) return "No matches"
    return `${this.#index + 1} of ${this.#matches.length}`
  }

  /**
   * Highlights every hit that is drawn, and the hits on the current line more strongly.
   *
   * @returns The hits on the current line.
   */
  #highlight(): Range[] {
    CSS.highlights.delete(HIGHLIGHT.hit)
    CSS.highlights.delete(HIGHLIGHT.currentHit)
    if (!this.#query) return []
    const limit = this.#options.settings.maxSearchHighlights
    const hits = findTextRanges(this.#options.tree.element, this.#query, limit)
    CSS.highlights.set(HIGHLIGHT.hit, new Highlight(...hits))
    if (!this.#currentLine) return []
    const currentHits = findTextRanges(this.#currentLine, this.#query, limit)
    CSS.highlights.set(HIGHLIGHT.currentHit, new Highlight(...currentHits))
    return currentHits
  }
}

/**
 * Normalizes a query: search ignores case and surrounding spaces.
 *
 * @param value - The text in the input.
 * @returns The query.
 */
function normalizeQuery(value: string): string {
  return lowerCaseKeepingLength(value.trim())
}
