import { m } from "../paraglide/messages"
import { Formatter } from "../language/formatter"
import type { OpenedFile } from "../language/language"
import type { SearchHistory } from "../search-history"
import { DEFAULT_SETTINGS, type Settings } from "../settings"
import { CLASS } from "./classes"
import { createErrorBanner } from "./components/error-banner"
import { SearchBox } from "./components/search-box"
import { SourceView } from "./components/source-view"
import { StatusBar } from "./components/status-bar"
import { Toolbar } from "./components/toolbar"
import { createElement } from "./dom"
import { Observable } from "./observable"
import { applyTheme } from "./theme"
import { StickyHeaders } from "./tree/sticky-headers"
import { TokenHint } from "./tree/token-hint"
import { TreeView } from "./tree/tree-view"

/** Which view of the file is shown: the beautified tree or the unformatted source. */
export type ViewMode = "formatted" | "source"

/**
 * The page that replaces the browser's own view of the file.
 *
 * @remarks
 * It creates the parts of the page, connects them through shared state (the view mode,
 * whether lines wrap and whether long values are hidden) and handles the keyboard shortcuts
 * that apply to the whole page.
 */
export class Viewer {
  readonly #root = createElement("html", CLASS.root)
  readonly #body = createElement("body")
  readonly #mode = new Observable<ViewMode>("formatted")
  readonly #wrap: Observable<boolean>
  readonly #hideLong: Observable<boolean>
  readonly #tree: TreeView
  readonly #search: SearchBox<object>

  /**
   * Builds the page. It is not shown until {@link Viewer.mount} is called.
   *
   * @param file - The file to show.
   * @param settings - Limits for layout, search and copying.
   * @param history - Where the searches of the file are kept, or null to keep none.
   */
  constructor(file: OpenedFile<object>, settings: Settings = DEFAULT_SETTINGS, history: SearchHistory | null = null) {
    const { nodes, syntax } = file
    const { conversion } = syntax
    // A broken file would fail to convert, or be converted from a guess at what it meant
    const conversionOffBecause = conversion && file.error ? m.conversionOff({ language: conversion.name }) : null
    applyTheme(this.#root, settings.theme)
    this.#wrap = new Observable(settings.wrapLines)
    this.#hideLong = new Observable(settings.hideLongValues)
    const formatter = new Formatter(syntax, settings.copyIndent)

    this.#tree = new TreeView(nodes, {
      syntax,
      longValues: settings,
      hideLongValues: settings.hideLongValues,
      lineNumbers: formatter.lineNumbers(nodes),
    })
    const { openDepth } = settings
    if (openDepth === "auto") this.#tree.unfoldWithinBudget(settings.initialLineBudget)
    else this.#tree.showLevels(openDepth === "all" ? Infinity : openDepth)
    this.#search = new SearchBox({ tree: this.#tree, nodes, settings, history })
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
    })

    if (settings.stickyHeaderLines > 0) {
      toolbar.element.appendChild(new StickyHeaders(this.#tree, toolbar.element, settings).element)
    }
    toolbar.element.appendChild(this.#search.marks.element)

    const head = createElement("head")
    head.appendChild(createElement("title", undefined, file.fileName))
    this.#root.append(head, this.#body)
    this.#body.appendChild(toolbar.element)
    if (file.error) {
      const marker = file.stopsAtError && file.nodes.length > 0 ? this.#tree.markWhereReadingStopped(file.error) : null
      const jump = marker
        ? (): void => {
            this.#mode.set("formatted")
            marker.scrollIntoView({ block: "center" })
          }
        : null
      this.#body.appendChild(createErrorBanner(file, file.error, jump))
    }
    this.#body.append(this.#tree.element, sourceView.element, statusBar.element, new TokenHint(this.#tree).element)

    this.#mode.subscribe((mode) => {
      this.#tree.element.classList.toggle(CLASS.hidden, mode === "source")
      sourceView.setVisible(mode === "source")
    })
    this.#wrap.subscribe((wrap) => {
      this.#body.classList.toggle(CLASS.noWrap, !wrap)
    })
    this.#hideLong.subscribe((hide, previous) => {
      if (hide === previous) return
      this.#tree.setHideLongValues(hide)
      sourceView.setHideLongLines(hide)
      this.#search.refresh()
    })
    document.addEventListener("keydown", (event) => {
      this.#onKeyDown(event)
    })
  }

  /** Shows the page in place of the document's content, which must already be empty. */
  mount(): void {
    document.appendChild(this.#root)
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
