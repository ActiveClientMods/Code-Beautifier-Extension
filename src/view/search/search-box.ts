import type { Settings } from "../../settings/settings"
import { findMatches, type SearchMatch } from "../../formats/core/find"
import { DEFAULT_SEARCH_OPTIONS, type SearchOptions, TextQuery, wildcardPattern } from "../../formats/core/query"
import type { PathSyntax } from "../../formats/core/syntax"
import { m } from "../../paraglide/messages"
import type { SavedSearch, SearchHistory } from "./search-history"
import { CLASS, HIGHLIGHT } from "../classes"
import type { Component } from "../component"
import { createButton, createElement, setPressed } from "../dom"
import { createIcon } from "../icons"
import { arriveAt } from "../motion"
import { WRITTEN_EVENT } from "../tree/lazy-drawing"
import { expandLongValue, shortenedValueOf } from "../tree/long-values"
import { findTextRanges, nameRangeOf } from "../tree/text-ranges"
import type { TreeView } from "../tree/tree-view"
import { SearchHint } from "./search-hint"
import { SearchHistoryList } from "./search-history-list"
import { SearchMarks } from "./search-marks"

/** The rest of a shortened value is shown for a match in it up to this many characters. */
const EXPAND_FOR_SEARCH_LIMIT = 50_000

/** Which way to move through the matches. */
export type SearchDirection = 1 | -1

/** A switch of the search box that changes how the text is matched. */
interface OptionSwitch {
  readonly option: keyof SearchOptions
  /** What the button shows. */
  readonly text: string
  /** Returns its name, also the start of its tooltip. */
  readonly label: () => string
  /** The letter that switches it with Alt in the search box. */
  readonly key: string
}

/** The switches, in the order they are shown. The keys are the ones code editors use. */
const OPTION_SWITCHES: readonly OptionSwitch[] = [
  { option: "caseSensitive", text: "Aa", label: m.matchCase, key: "c" },
  { option: "wholeWord", text: "ab", label: m.matchWholeWord, key: "w" },
  { option: "regex", text: ".*", label: m.useRegex, key: "r" },
]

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
  readonly settings: Pick<Settings, "maxSearchHighlights">
  /** Where searches run with Enter are kept, or null to keep none. */
  readonly history?: SearchHistory | null
  /** Stops following the window when the view is closed. */
  readonly signal?: AbortSignal
}

/**
 * The search box of the toolbar. It also goes to an entry by its path.
 *
 * @remarks
 * Three switches change how the text is matched: case, whole words and regular expressions.
 * Input the language reads as a path, such as `/orders/order[2]` in XML, goes to that entry
 * (see {@link PathSyntax}), unless regular expressions are switched on. A query that selects
 * several entries, such as `//order[@status='open']`, highlights their names, and Enter steps
 * through them. Everything else is a search.
 *
 * Nothing is looked up while typing or pasting. Enter runs the search, so the page never jumps
 * around and large files are not searched for every key press. Changing the text clears the
 * results of the last search, so the counter never describes text that is no longer there.
 * Searches run with Enter are kept in the history, which the empty box offers again in a list.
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
  /** The strip next to the scrollbar that marks the matches. The page places it. */
  readonly marks: SearchMarks<N>

  readonly #options: SearchBoxOptions<N>
  readonly #paths: PathSyntax<N>
  readonly #input = createElement("input", CLASS.searchInput)
  readonly #counter = createElement("span", CLASS.searchCounter)
  readonly #switches = new Map<keyof SearchOptions, HTMLButtonElement>()
  #searchOptions: SearchOptions = DEFAULT_SEARCH_OPTIONS
  /** The text searched for, as typed but without surrounding spaces. */
  #text = ""
  #query: TextQuery | null = null
  /** Whether the text is not a valid regular expression, or the path cannot be read. */
  #isInvalid = false
  /** The path in the input, or an empty string while it holds a search. */
  #path = ""
  /** The lines with a hit, or the entries the path selects. */
  #matches: SearchMatch<N>[] = []
  #index = -1
  #currentLine: HTMLElement | null = null
  /** Whether the page's highlights show this box's hits, which they do while its view is in front. */
  #ownsHighlights = true
  readonly #history: SearchHistory | null
  readonly #historyList: SearchHistoryList | null
  readonly #hint = new SearchHint((pattern) => {
    this.#runSaved({ text: pattern, options: { ...this.#searchOptions, regex: true } })
  })

  /**
   * Creates the search box.
   *
   * @param options - The view, the file and the settings.
   */
  constructor(options: SearchBoxOptions<N>) {
    this.#options = options
    this.#paths = options.tree.syntax.paths
    this.marks = new SearchMarks(
      options.tree,
      (index) => {
        this.#showMatch(index)
      },
      options.signal,
    )
    this.#history = options.history ?? null
    this.#historyList = this.#history
      ? new SearchHistoryList(this.#history, this.#input, (search) => {
          this.#runSaved(search)
        })
      : null
    void this.#historyList?.load()
    this.#setUpInput()
    this.element.append(
      createIcon("search"),
      this.#input,
      this.#counter,
      ...this.#createSwitches(),
      ...this.#createStepButtons(),
    )
    if (this.#historyList) this.element.appendChild(this.#historyList.element)
    this.element.appendChild(this.#hint.element)
    this.#listen()
  }

  /** Gives the input its texts for the language's paths and for screen readers. */
  #setUpInput(): void {
    const paths = this.#paths
    this.#input.type = "search"
    this.#input.placeholder = m.searchPlaceholder({ pathKind: paths.kind })
    this.#input.spellcheck = false
    this.#input.title = m.searchTitle({ example: paths.example, queryExample: paths.queryExample })
    this.#input.setAttribute("aria-label", m.searchLabel())
    this.#counter.setAttribute("aria-live", "polite")
  }

  /**
   * Creates the switches that change how the text is matched, all off.
   *
   * @returns The switches, in the order they are shown.
   */
  #createSwitches(): HTMLButtonElement[] {
    return OPTION_SWITCHES.map(({ option, text, label, key }) => {
      const button = createButton({
        label: text,
        action: `search-${option}`,
        title: m.switchTitle({ label: label(), key: key.toUpperCase() }),
        onClick: () => {
          this.#toggleOption(option)
        },
      })
      button.classList.add(CLASS.searchSwitch)
      button.setAttribute("aria-label", label())
      setPressed(button, false)
      this.#switches.set(option, button)
      return button
    })
  }

  /**
   * Creates the buttons that go to the previous and the next match.
   *
   * @returns The buttons.
   */
  #createStepButtons(): HTMLButtonElement[] {
    return [
      createButton({
        label: m.previousMatch(),
        action: "search-previous",
        title: m.previousMatchTitle(),
        icon: "chevronUp",
        iconOnly: true,
        onClick: () => {
          this.step(-1)
        },
      }),
      createButton({
        label: m.nextMatch(),
        action: "search-next",
        title: m.nextMatchTitle(),
        icon: "chevronDown",
        iconOnly: true,
        onClick: () => {
          this.step(1)
        },
      }),
    ]
  }

  /**
   * Follows the input, the box's focus and lines the tree writes: changed text clears the
   * results, the empty box offers the history, and written lines get their highlights.
   */
  #listen(): void {
    this.#options.tree.element.addEventListener(WRITTEN_EVENT, (event) => {
      if (event instanceof CustomEvent) this.#highlightWritten(event.detail as readonly Element[])
    })
    this.element.addEventListener("focusout", (event) => {
      if (!(event.relatedTarget instanceof Node && this.element.contains(event.relatedTarget))) this.#hint.hide()
    })
    this.#input.addEventListener("input", () => {
      if (this.#hasSearched() && !this.#isSearched(this.#input.value)) this.#run("")
      if (this.#input.value === "") this.#historyList?.open("")
      else this.#historyList?.close()
    })
    this.#input.addEventListener("focus", () => {
      if (this.#input.value === "") this.#historyList?.open("")
    })
    this.#input.addEventListener("blur", () => {
      this.#historyList?.close()
    })
    this.#input.addEventListener("keydown", (event) => {
      this.#onKeyDown(event)
    })
  }

  /**
   * Highlights the hits again and shows the hidden ones on the current line, after lines were
   * written anew, such as when long values were hidden or shown.
   */
  refresh(): void {
    if (this.#currentLine) this.#showHiddenHits(this.#currentLine)
    this.#highlight()
  }

  /**
   * Highlights the hits again, once the view is back in front.
   *
   * @remarks
   * There is one set of highlights for the whole page, so only the view in front may use it.
   */
  restoreHighlights(): void {
    this.#ownsHighlights = true
    this.#highlight()
  }

  /** Takes the hits out of the page's highlights, when another view comes to the front. */
  clearHighlights(): void {
    this.#ownsHighlights = false
    CSS.highlights.delete(HIGHLIGHT.hit)
    CSS.highlights.delete(HIGHLIGHT.currentHit)
  }

  /** Moves the keyboard focus into the search box and selects its text. */
  focus(): void {
    this.#input.focus()
    this.#input.select()
  }

  /**
   * Switches an option of the search on or off and searches again.
   *
   * @param option - The option.
   */
  #toggleOption(option: keyof SearchOptions): void {
    this.#searchOptions = { ...this.#searchOptions, [option]: !this.#searchOptions[option] }
    const button = this.#switches.get(option)
    if (button) setPressed(button, this.#searchOptions[option])
    if (this.#hasSearched()) this.#run(this.#input.value)
  }

  /**
   * Returns whether a search or path was run and its results are shown.
   *
   * @returns True after Enter, until the text changes or is cleared.
   */
  #hasSearched(): boolean {
    return this.#text !== "" || this.#path !== ""
  }

  /**
   * Returns whether some text is what the last search ran with.
   *
   * @param value - The text in the input.
   * @returns True if it is the same apart from surrounding spaces.
   */
  #isSearched(value: string): boolean {
    return value.trim() === (this.#path || this.#text)
  }

  /**
   * Goes to the next or the previous match, wrapping around at the ends.
   *
   * @param direction - 1 for the next match, -1 for the previous one.
   */
  step(direction: SearchDirection): void {
    const count = this.#matches.length
    if (count > 0) this.#showMatch((this.#index + direction + count) % count)
  }

  /**
   * Goes to a match: unfolds the way there and scrolls to it.
   *
   * @param index - The match's place in the list of matches.
   */
  #showMatch(index: number): void {
    this.#index = index
    const match = this.#matches[index]
    const { tree } = this.#options
    if (match && this.#path) tree.goTo(match.node)
    if (!match || this.#path) this.#showCurrent(null)
    else if (match.isClosingLine) this.#showCurrent(tree.revealClosingLine(match.node))
    else this.#showCurrent(tree.reveal(match.node))
  }

  /**
   * Handles Enter (search, go to the next match, or go to the path) and Escape (clear) in the input.
   * Escape does one thing at a time: it closes the history list or clears the search, and does
   * not go on to clear the selection.
   *
   * @param event - The key press.
   */
  #onKeyDown(event: KeyboardEvent): void {
    const list = this.#historyList
    if (list?.onKey(event)) {
      event.preventDefault()
    } else if (event.key === "ArrowDown" && list && !list.isOpen) {
      event.preventDefault()
      list.open(this.#input.value)
    } else if (event.key === "Escape" && list?.isOpen) {
      event.stopPropagation()
      list.close()
    } else if (event.key === "Enter") {
      event.preventDefault()
      list?.close()
      const { value } = this.#input
      const isSame = this.#hasSearched() && this.#isSearched(value)
      if (isSame && (this.#index >= 0 || !this.#path)) {
        this.step(event.shiftKey ? -1 : 1)
      } else {
        this.#run(value, true)
        this.#remember()
      }
    } else if (event.altKey && OPTION_SWITCHES.some(({ key }) => key === event.key.toLowerCase())) {
      event.preventDefault()
      const found = OPTION_SWITCHES.find(({ key }) => key === event.key.toLowerCase())
      if (found) this.#toggleOption(found.option)
    } else if (event.key === "Escape") {
      event.stopPropagation()
      this.#input.value = ""
      this.#run("")
      this.#input.blur()
    }
  }

  /**
   * Runs an earlier search again, with the switches it was run with.
   *
   * @param search - The search.
   */
  #runSaved(search: SavedSearch): void {
    this.#input.value = search.text
    this.#searchOptions = search.options
    for (const [option, button] of this.#switches) setPressed(button, search.options[option])
    this.#run(search.text, true)
    this.#remember()
  }

  /** Adds the search that just ran to the history, unless it is empty or not valid. */
  #remember(): void {
    const text = this.#path || this.#text
    if (text && !this.#isInvalid) void this.#history?.add({ text, options: this.#searchOptions })
  }

  /**
   * Searches and goes to the first match, or looks up a path.
   *
   * @param value - The text in the input.
   * @param goToPath - Whether to go to the first entry if the input is a path that is found.
   */
  #run(value: string, goToPath = false): void {
    const { nodes, tree } = this.#options
    const text = value.trim()
    const path = !this.#searchOptions.regex && this.#paths.isPath(value) ? text : ""
    this.#path = path
    this.#text = path ? "" : text
    this.#query = null
    this.#isInvalid = false
    this.#matches = []
    if (path) {
      const found = this.#paths.findAll(path)
      this.#isInvalid = found === null
      this.#matches = (found ?? []).map((node) => ({ node, isClosingLine: false }))
    } else if (this.#text) {
      try {
        this.#query = new TextQuery(this.#text, this.#searchOptions)
        this.#matches = findMatches(nodes, this.#query, tree.syntax)
      } catch {
        this.#isInvalid = true
      }
    }
    this.#index = -1
    this.#hint.hide()
    if (this.#matches.length > 0 && (goToPath || !path)) this.step(1)
    else this.#showCurrent(null)
    if (this.#text && this.#matches.length === 0) this.#suggestWildcard()
  }

  /**
   * Offers the search with `*` read as any text, when a search with `*` found nothing and
   * that one finds something.
   */
  #suggestWildcard(): void {
    const pattern = wildcardPattern(this.#text, this.#searchOptions)
    if (!pattern) return
    const { nodes, tree } = this.#options
    let count = 0
    try {
      count = findMatches(nodes, new TextQuery(pattern, { ...this.#searchOptions, regex: true }), tree.syntax).length
    } catch {
      // Still not a valid regular expression, such as `(a*`
    }
    if (count > 0) this.#hint.show(pattern, this.#searchOptions.regex, count)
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
    const notFound = (this.#path !== "" || this.#text !== "") && this.#matches.length === 0
    this.element.classList.toggle(CLASS.searchNoMatch, notFound)
    const currentHits = this.#highlight()
    this.marks.show(this.#matches, this.#index)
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
      const { shown = "", hidden = "" } = shortenedValueOf(badge) ?? {}
      // A hit may start in the shown part and end in the hidden one.
      if (!query.hits(shown + hidden).some(([, end]) => end > shown.length)) continue
      if (hidden.length <= EXPAND_FOR_SEARCH_LIMIT) expandLongValue(badge)
      else badge.classList.add(CLASS.moreHasHit)
    }
  }

  /**
   * Returns what the counter shows.
   *
   * @returns For example "3 of 14", "No matches", "Found" or "12 found" for a path, or nothing
   *   without a query.
   */
  #counterText(): string {
    const count = this.#matches.length
    if (this.#isInvalid) return this.#path ? m.invalidPath() : m.invalidPattern()
    const position = m.matchPosition({ position: this.#index + 1, count })
    if (this.#path) {
      if (count === 0) return m.notFound()
      if (count === 1) return m.found()
      return this.#index < 0 ? m.foundCount({ count }) : position
    }
    if (!this.#query) return ""
    if (count === 0) return m.noMatches()
    return position
  }

  /**
   * Highlights every hit that is drawn, and the hits on the current line more strongly.
   *
   * @returns The hits on the current line.
   */
  #highlight(): Range[] {
    if (!this.#ownsHighlights) return []
    CSS.highlights.delete(HIGHLIGHT.hit)
    CSS.highlights.delete(HIGHLIGHT.currentHit)
    if (this.#path) {
      this.#highlightNames()
      return []
    }
    if (!this.#query) return []
    const limit = this.#options.settings.maxSearchHighlights
    const hits = findTextRanges(this.#options.tree.element, this.#query, limit)
    CSS.highlights.set(HIGHLIGHT.hit, new Highlight(...hits))
    if (!this.#currentLine) return []
    const currentHits = findTextRanges(this.#currentLine, this.#query, limit)
    CSS.highlights.set(HIGHLIGHT.currentHit, new Highlight(...currentHits))
    return currentHits
  }

  /**
   * Adds the hits in lines that were just written to the highlights, up to the limit.
   *
   * @param views - The views whose lines were written.
   */
  #highlightWritten(views: readonly Element[]): void {
    const highlight = CSS.highlights.get(HIGHLIGHT.hit)
    if (!highlight || !this.#ownsHighlights || !this.#query || this.#path) return
    const limit = this.#options.settings.maxSearchHighlights
    for (const view of views) {
      if (highlight.size >= limit) return
      for (const range of findTextRanges(view, this.#query, limit - highlight.size)) highlight.add(range)
    }
  }

  /**
   * Highlights the names of the drawn entries a query selects, and the current one more strongly.
   *
   * @remarks
   * A path to one entry selects it instead, so nothing is highlighted.
   */
  #highlightNames(): void {
    if (this.#matches.length < 2) return
    const { tree, settings } = this.#options
    const ranges: Range[] = []
    for (const { node } of this.#matches) {
      const line = tree.drawnLineOf(node)
      if (line) ranges.push(nameRangeOf(line))
      if (ranges.length >= settings.maxSearchHighlights) break
    }
    CSS.highlights.set(HIGHLIGHT.hit, new Highlight(...ranges))
    const current = this.#matches[this.#index]
    const line = current && tree.drawnLineOf(current.node)
    if (line) CSS.highlights.set(HIGHLIGHT.currentHit, new Highlight(nameRangeOf(line)))
  }
}
