import type { ParsedFile, ParseError } from "../parsed-file"
import { INITIAL_LINE_BUDGET } from "../settings"
import { formatDocument } from "../xml/format"
import { isElement } from "../xml/nodes"
import { CLASS } from "./classes"
import { copyToClipboard } from "./clipboard"
import { appendButton, createElement, setPressed } from "./dom"
import { createErrorBanner } from "./error-banner"
import { pluralize } from "./plural"
import { Search } from "./search"
import { StatusBar } from "./status-bar"
import { TreeView } from "./tree-view"

const LEVEL_BUTTONS = [1, 2, 3, 4, 5]

/**
 * The page that replaces Edge's XML viewer: a toolbar, an error banner for broken
 * files, the beautified tree or the source text, and a status bar.
 */
export class Viewer {
  readonly #file: ParsedFile
  readonly #root = createElement("html", CLASS.root)
  readonly #body = createElement("body")
  readonly #toolbar = createElement("div", CLASS.toolbar)
  readonly #tree: TreeView
  readonly #statusBar: StatusBar
  readonly #beautifiedButton: HTMLButtonElement
  readonly #sourceButton: HTMLButtonElement
  /** Built the first time Source view is opened. */
  #sourceView: HTMLPreElement | null = null
  #inSource = false

  /** Builds the page. It is not shown until {@link Viewer.mount} is called. */
  constructor(file: ParsedFile) {
    this.#file = file
    const fileName = decodeURIComponent(location.pathname.split("/").pop() ?? "")
    const head = createElement("head")
    head.appendChild(createElement("title", undefined, fileName))
    this.#root.append(head, this.#body)

    this.#tree = new TreeView(file.nodes, file.declaration)
    this.#tree.unfoldWithinBudget(INITIAL_LINE_BUDGET)
    this.#statusBar = new StatusBar(this.#tree)

    const stats = countElements(file.nodes)
    this.#toolbar.append(
      createElement("span", CLASS.fileName, fileName),
      createElement("span", CLASS.stats, `${pluralize(stats.count, "element")} · depth ${stats.depth}`),
      new Search(this.#tree, () => !this.#inSource).element,
    )
    const viewGroup = this.#toolbar.appendChild(createElement("span", CLASS.buttonGroup))
    this.#beautifiedButton = appendButton(viewGroup, {
      label: "Beautified",
      title: "Highlighted, indented view",
      onClick: () => {
        this.#showSource(false)
      },
    })
    this.#sourceButton = appendButton(viewGroup, {
      label: "Source",
      title: "The XML as Edge read it, unformatted",
      onClick: () => {
        this.#showSource(true)
      },
    })
    this.#appendFoldButtons()
    this.#appendWrapButton()
    this.#appendCopyButton()

    this.#body.appendChild(this.#toolbar)
    if (file.error) this.#body.appendChild(this.#createErrorBanner(file.error))
    this.#body.append(this.#tree.element, this.#statusBar.element)
    this.#showSource(false)
  }

  /** Shows the page in place of the document's content, which must already be empty. */
  mount(): void {
    document.appendChild(this.#root)
  }

  #appendFoldButtons(): void {
    const foldGroup = this.#toolbar.appendChild(createElement("span", [CLASS.buttonGroup, CLASS.beautifiedOnly]))
    appendButton(foldGroup, {
      label: "Expand all",
      onClick: () => {
        this.#tree.showLevels(Infinity)
      },
    })
    appendButton(foldGroup, {
      label: "Collapse all",
      onClick: () => {
        this.#tree.showLevels(0)
      },
    })

    const levelGroup = this.#toolbar.appendChild(createElement("span", [CLASS.buttonGroup, CLASS.beautifiedOnly]))
    levelGroup.appendChild(createElement("span", CLASS.label, "Levels"))
    for (const level of LEVEL_BUTTONS) {
      appendButton(levelGroup, {
        label: String(level),
        title: `Show ${pluralize(level, "level")}`,
        onClick: () => {
          this.#tree.showLevels(level)
        },
      })
    }
  }

  #appendWrapButton(): void {
    const wrapButton = appendButton(this.#toolbar, {
      label: "Wrap",
      title: "Wrap long lines",
      onClick: () => {
        const noWrap = this.#body.classList.toggle(CLASS.noWrap)
        setPressed(wrapButton, !noWrap)
      },
    })
    setPressed(wrapButton, true)
  }

  #appendCopyButton(): void {
    const copyButton = appendButton(this.#toolbar, {
      label: "Copy",
      title: "Copy the whole file (formatted, or as-is in Source view)",
      onClick: () => {
        const text = this.#inSource ? this.#sourceText() : formatDocument(this.#file.nodes, this.#file.declaration)
        void copyToClipboard(text, copyButton)
      },
    })
  }

  #createErrorBanner(error: ParseError): HTMLElement {
    const banner = createErrorBanner(error, this.#file)
    const marker = this.#tree.markWhereReadingStopped(error)
    appendButton(banner, {
      label: "Jump to where reading stopped",
      onClick: () => {
        this.#showSource(false)
        marker.scrollIntoView({ block: "center" })
      },
    })
    return banner
  }

  #showSource(inSource: boolean): void {
    this.#inSource = inSource
    if (inSource) this.#sourceView ??= this.#createSourceView()
    this.#tree.element.classList.toggle(CLASS.hidden, inSource)
    this.#sourceView?.classList.toggle(CLASS.hidden, !inSource)
    this.#toolbar.classList.toggle(CLASS.toolbarInSource, inSource)
    setPressed(this.#beautifiedButton, !inSource)
    setPressed(this.#sourceButton, inSource)
  }

  #createSourceView(): HTMLPreElement {
    const view = createElement("pre", CLASS.source, this.#sourceText())
    if (this.#file.rawText === null) {
      view.title = "Rebuilt from what Edge parsed: quoting and entities may differ slightly from the file"
    }
    return this.#body.insertBefore(view, this.#statusBar.element)
  }

  /** The file's text when it is known, or else the XML rebuilt from what Edge parsed. */
  #sourceText(): string {
    const { rawText, declaration, nodes } = this.#file
    if (rawText !== null) return rawText
    const serializer = new XMLSerializer()
    const parts = nodes.map((node) => serializer.serializeToString(node))
    if (declaration) parts.unshift(declaration)
    return parts.join("\n")
  }
}

interface ElementStats {
  count: number
  /** The deepest level of nesting, where the root element is level 1. */
  depth: number
}

function countElements(nodes: readonly Node[]): ElementStats {
  let count = 0
  let depth = 0
  const visit = (element: Element, level: number): void => {
    count++
    depth = Math.max(depth, level)
    for (const child of element.children) visit(child, level + 1)
  }
  for (const node of nodes) if (isElement(node)) visit(node, 1)
  return { count, depth }
}
