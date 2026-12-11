import { m } from "../paraglide/messages"
import { Formatter } from "../formats/core/formatter"
import type { OpenedFile } from "../formats/core/language"
import type { SearchHistory } from "./search/search-history"
import { DEFAULT_SETTINGS, type Settings } from "../settings/settings"
import { CLASS } from "./classes"
import { createErrorBanner } from "./components/error-banner"
import { SearchBox } from "./search/search-box"
import { SourceView } from "./components/source-view"
import { StatusBar } from "./components/status-bar"
import { Toolbar } from "./components/toolbar"
import type { Component } from "./component"
import { createElement } from "./dom"
import { Observable } from "./observable"
import { StickyHeaders } from "./tree/sticky-headers"
import { TokenHint } from "./tree/token-hint"
import { TreeView } from "./tree/tree-view"

/** Which view of the file is shown: the beautified tree or the unformatted source. */
export type ViewMode = "formatted" | "source"

/** Where a page was scrolled to, in pixels. */
interface ScrollPosition {
  readonly left: number
  readonly top: number
}

/**
 * The view of one file: its toolbar, the tree, the source, the status bar and what goes with them.
 *
 * @remarks
 * It creates the parts of the view, connects them through shared state (the view mode,
 * whether lines wrap and whether long values are hidden) and handles the keyboard shortcuts
 * that apply to the whole page.
 *
 * Several views can share a page, one of them in front. Only that one is shown, handles the
 * shortcuts and highlights its search hits, because the page has one set of highlights. A view
 * remembers where the page was scrolled when it goes to the background, and goes back there
 * when it comes to the front. A view starts in front.
 */
export class Viewer implements Component {
  readonly element = createElement("div", CLASS.view)
  /** Ends what the parts listen to outside the view, such as the window's scrolling. */
  readonly #lifetime = new AbortController()
  #isActive = true
  #scroll: ScrollPosition = { left: 0, top: 0 }
  readonly #mode = new Observable<ViewMode>("formatted")
  readonly #wrap: Observable<boolean>
  readonly #hideLong: Observable<boolean>
  readonly #tree: TreeView
  readonly #search: SearchBox<object>
  readonly #toolbar: HTMLElement
  #notice: HTMLElement | null = null

  /**
   * Builds the view. Its owner puts its element into the page.
   *
   * @param file - The file to show.
   * @param settings - Limits for layout, search and copying.
   * @param history - Where the searches of the file are kept, or null to keep none.
   * @param openInTabs - Moves the file to the workspace, from a button in the toolbar. Null shows no such button.
   */
  constructor(
    file: OpenedFile<object>,
    settings: Settings = DEFAULT_SETTINGS,
    history: SearchHistory | null = null,
    openInTabs: (() => void) | null = null,
  ) {
    const { nodes, syntax } = file
    const { conversion } = syntax
    // A broken file would fail to convert, or be converted from a guess at what it meant
    const conversionOffBecause = conversion && file.error ? m.conversionOff({ language: conversion.name }) : null
    const { signal } = this.#lifetime
    this.#wrap = new Observable(settings.wrapLines)
    this.#hideLong = new Observable(settings.hideLongValues)
    const formatter = new Formatter(syntax, settings.copyIndent)

    this.#tree = new TreeView(nodes, {
      syntax,
      longValues: settings,
      hideLongValues: settings.hideLongValues,
      lineNumbers: formatter.lineNumbers(nodes),
      signal,
    })
    const { openDepth } = settings
    if (openDepth === "auto") this.#tree.unfoldWithinBudget(settings.initialLineBudget)
    else this.#tree.showLevels(openDepth === "all" ? Infinity : openDepth)
    this.#search = new SearchBox({ tree: this.#tree, nodes, settings, history, signal })
    const sourceView = new SourceView(file, settings)
    const statusBar = new StatusBar({
      tree: this.#tree,
      formatter,
      copyFeedbackMs: settings.copyFeedbackMs,
      copyIndent: settings.copyIndent,
      conversionOffBecause,
    })
    const toolbar = new Toolbar({
      fileName: file.fileName,
      stats: file.stats,
      entryKind: syntax.entryKind,
      search: this.#search,
      tree: this.#tree,
      mode: this.#mode,
      wrap: this.#wrap,
      hideLong: this.#hideLong,
      copyText: () => (this.#mode.value === "source" ? file.sourceText : formatter.formatAll(nodes)),
      copyFeedbackMs: settings.copyFeedbackMs,
      copyConverted: conversion
        ? {
            name: conversion.name,
            getText: () => conversion.convert(null, settings.copyIndent),
            offBecause: conversionOffBecause,
          }
        : null,
      openInTabs,
    })

    if (settings.stickyHeaderLines > 0) {
      toolbar.element.appendChild(new StickyHeaders(this.#tree, toolbar.element, settings, signal).element)
    }
    toolbar.element.appendChild(this.#search.marks.element)

    this.element.appendChild(toolbar.element)
    this.#toolbar = toolbar.element
    if (file.error) {
      const marker = file.stopsAtError && file.nodes.length > 0 ? this.#tree.markWhereReadingStopped(file.error) : null
      const jump = marker
        ? (): void => {
            this.#mode.set("formatted")
            marker.scrollIntoView({ block: "center" })
          }
        : null
      this.element.appendChild(createErrorBanner(file, file.error, jump))
    }
    this.element.append(
      this.#tree.element,
      sourceView.element,
      statusBar.element,
      new TokenHint(this.#tree, signal).element,
    )

    this.#mode.subscribe((mode) => {
      this.#tree.element.classList.toggle(CLASS.hidden, mode === "source")
      sourceView.setVisible(mode === "source")
    })
    this.#wrap.subscribe((wrap) => {
      this.element.classList.toggle(CLASS.noWrap, !wrap)
    })
    this.#hideLong.subscribe((hide, previous) => {
      if (hide === previous) return
      this.#tree.setHideLongValues(hide)
      sourceView.setHideLongLines(hide)
      this.#search.refresh()
    })
    document.addEventListener(
      "keydown",
      (event) => {
        if (this.#isActive) this.#onKeyDown(event)
      },
      { signal },
    )
  }

  /**
   * Whether the view is in front.
   *
   * @returns Whether it is.
   */
  get isActive(): boolean {
    return this.#isActive
  }

  /**
   * Shows a note under the toolbar in place of an earlier one, such as that the view shows a
   * stored copy of the file.
   *
   * @param notice - The note, or null to show none.
   */
  setNotice(notice: HTMLElement | null): void {
    this.#notice?.remove()
    this.#notice = notice
    if (notice) this.#toolbar.after(notice)
  }

  /** Brings the view to the front: shows it, scrolls back to where it was and highlights its hits. */
  activate(): void {
    if (this.#isActive || this.#lifetime.signal.aborted) return
    this.#isActive = true
    this.element.hidden = false
    scrollTo({ ...this.#scroll, behavior: "instant" })
    this.#search.restoreHighlights()
  }

  /** Sends the view to the background: remembers where the page is scrolled and hides the view. */
  deactivate(): void {
    if (!this.#isActive) return
    this.#isActive = false
    this.#scroll = { left: scrollX, top: scrollY }
    this.#search.clearHighlights()
    this.element.hidden = true
  }

  /** Closes the view: takes it out of the page and stops everything it listens to. */
  dispose(): void {
    this.deactivate()
    this.#lifetime.abort()
    this.element.remove()
  }

  /**
   * Handles the page-wide shortcuts: Escape clears the selection, and in the beautified
   * view Ctrl+F focuses the search box and F3 goes to the next or previous match.
   *
   * @param event - The key press.
   */
  #onKeyDown(event: KeyboardEvent): void {
    if (event.key === "Escape") this.#tree.selected.set(null)
    if (this.#mode.value !== "formatted") return
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "f") {
      event.preventDefault()
      this.#search.focus()
    } else if (event.key === "F3") {
      event.preventDefault()
      this.#search.step(event.shiftKey ? -1 : 1)
    }
  }
}
