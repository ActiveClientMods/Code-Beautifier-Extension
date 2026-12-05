import type { XmlDocument } from "../document/xml-document"
import { DEFAULT_SETTINGS, type Settings } from "../settings"
import { Formatter } from "../language/formatter"
import { LayoutPolicy } from "../xml/layout"
import { XmlSyntax } from "../xml/xml-syntax"
import { CLASS } from "./classes"
import { createErrorBanner } from "./components/error-banner"
import { SearchBox } from "./components/search-box"
import { SourceView } from "./components/source-view"
import { StatusBar } from "./components/status-bar"
import { Toolbar } from "./components/toolbar"
import { createElement } from "./dom"
import { Observable } from "./observable"
import { StickyHeaders } from "./tree/sticky-headers"
import { TreeView } from "./tree/tree-view"

/** Which view of the file is shown: the beautified tree or the unformatted source. */
export type ViewMode = "formatted" | "source"

/**
 * The page that replaces the browser's XML viewer.
 *
 * @remarks
 * It creates the parts of the page, connects them through shared state (the view mode and
 * whether lines wrap) and handles the keyboard shortcuts that apply to the whole page.
 */
export class Viewer {
  readonly #root = createElement("html", CLASS.root)
  readonly #body = createElement("body")
  readonly #mode = new Observable<ViewMode>("formatted")
  readonly #wrap = new Observable(true)
  readonly #tree: TreeView<Node>
  readonly #search: SearchBox<Node>

  /**
   * Builds the page. It is not shown until {@link Viewer.mount} is called.
   *
   * @param xml - The document to show.
   * @param settings - Limits for layout, search and copying.
   */
  constructor(xml: XmlDocument, settings: Settings = DEFAULT_SETTINGS) {
    const layout = new LayoutPolicy(settings)
    const { topLevel } = xml
    const syntax = new XmlSyntax(layout, topLevel)
    const formatter = new Formatter(syntax, settings.copyIndent)

    const { nodes } = xml
    this.#tree = new TreeView(nodes, { syntax, longValues: settings, lineNumbers: formatter.lineNumbers(nodes) })
    this.#tree.unfoldWithinBudget(settings.initialLineBudget)
    this.#search = new SearchBox({ tree: this.#tree, nodes, settings })
    const sourceView = new SourceView(xml)
    const statusBar = new StatusBar({
      tree: this.#tree,
      formatter,
      copyFeedbackMs: settings.copyFeedbackMs,
    })
    const toolbar = new Toolbar({
      fileName: xml.fileName,
      stats: xml.stats,
      search: this.#search,
      tree: this.#tree,
      mode: this.#mode,
      wrap: this.#wrap,
      copyText: () => (this.#mode.value === "source" ? xml.sourceText : formatter.formatAll(xml.nodes)),
      copyFeedbackMs: settings.copyFeedbackMs,
    })

    toolbar.element.appendChild(new StickyHeaders(this.#tree, toolbar.element, settings).element)

    const head = createElement("head")
    head.appendChild(createElement("title", undefined, xml.fileName))
    this.#root.append(head, this.#body)
    this.#body.appendChild(toolbar.element)
    if (xml.error) {
      const marker = this.#tree.markWhereReadingStopped(xml.error)
      this.#body.appendChild(
        createErrorBanner(xml.error, xml, () => {
          this.#mode.set("formatted")
          marker.scrollIntoView({ block: "center" })
        }),
      )
    }
    this.#body.append(this.#tree.element, sourceView.element, statusBar.element)

    this.#mode.subscribe((mode) => {
      this.#tree.element.classList.toggle(CLASS.hidden, mode === "source")
      sourceView.setVisible(mode === "source")
    })
    this.#wrap.subscribe((wrap) => {
      this.#body.classList.toggle(CLASS.noWrap, !wrap)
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
