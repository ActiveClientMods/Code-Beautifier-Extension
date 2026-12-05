import type { DocumentStats } from "../../document/xml-document"
import { CLASS } from "../classes"
import type { Component } from "../component"
import { createButton, createElement, setPressed } from "../dom"
import type { Observable } from "../observable"
import { pluralize } from "../plural"
import type { TreeView } from "../tree/tree-view"
import type { ViewMode } from "../viewer"
import { CopyButton } from "./copy-button"
import type { SearchBox } from "./search-box"

const LEVELS = [1, 2, 3, 4, 5] as const

/** What the toolbar shows and controls. */
export interface ToolbarOptions {
  readonly fileName: string
  readonly stats: DocumentStats
  readonly search: SearchBox
  /** The view the fold buttons act on. */
  readonly tree: TreeView
  /** Whether the beautified view or the source is shown. */
  readonly mode: Observable<ViewMode>
  /** Whether long lines wrap. */
  readonly wrap: Observable<boolean>
  /** Returns the text the Copy button copies. */
  readonly copyText: () => string
  /** How long the Copy button shows the outcome, in milliseconds. */
  readonly copyFeedbackMs: number
}

/** The bar at the top of the page: file name, search, view switch, folding, wrapping and copying. */
export class Toolbar implements Component {
  readonly element = createElement("div", CLASS.toolbar)

  /**
   * Creates the toolbar.
   *
   * @param options - What it shows and controls.
   */
  constructor({ fileName, stats, search, tree, mode, wrap, copyText, copyFeedbackMs }: ToolbarOptions) {
    const statsText = `${pluralize(stats.elementCount, "element")} · depth ${stats.depth}`
    this.element.append(
      createElement("span", CLASS.fileName, fileName),
      createElement("span", CLASS.stats, statsText),
      search.element,
      createViewSwitch(mode),
      createFoldButtons(tree),
      createLevelButtons(tree),
      createWrapButton(wrap),
      new CopyButton({
        label: "Copy",
        action: "copy",
        title: "Copy the whole file (formatted, or as-is in Source view)",
        feedbackMs: copyFeedbackMs,
        getText: copyText,
      }).element,
    )
    mode.subscribe((current) => {
      this.element.classList.toggle(CLASS.toolbarInSource, current === "source")
    })
  }
}

/**
 * Creates the Beautified and Source buttons.
 *
 * @param mode - The view mode they switch and show.
 * @returns The button group.
 */
function createViewSwitch(mode: Observable<ViewMode>): HTMLElement {
  const formatted = createButton({
    label: "Beautified",
    action: "view-formatted",
    title: "Highlighted, indented view",
    onClick: () => {
      mode.set("formatted")
    },
  })
  const source = createButton({
    label: "Source",
    action: "view-source",
    title: "The XML as the browser read it, unformatted",
    onClick: () => {
      mode.set("source")
    },
  })
  mode.subscribe((current) => {
    setPressed(formatted, current === "formatted")
    setPressed(source, current === "source")
  })
  const group = createElement("span", CLASS.buttonGroup)
  group.append(formatted, source)
  return group
}

/**
 * Creates the Expand all and Collapse all buttons.
 *
 * @param tree - The view they fold.
 * @returns The button group.
 */
function createFoldButtons(tree: TreeView): HTMLElement {
  const group = createElement("span", [CLASS.buttonGroup, CLASS.beautifiedOnly])
  group.append(
    createButton({
      label: "Expand all",
      action: "expand-all",
      onClick: () => {
        tree.showLevels(Infinity)
      },
    }),
    createButton({
      label: "Collapse all",
      action: "collapse-all",
      onClick: () => {
        tree.showLevels(0)
      },
    }),
  )
  return group
}

/**
 * Creates the buttons that show a number of levels.
 *
 * @param tree - The view they fold.
 * @returns The button group.
 */
function createLevelButtons(tree: TreeView): HTMLElement {
  const group = createElement("span", [CLASS.buttonGroup, CLASS.beautifiedOnly])
  group.appendChild(createElement("span", CLASS.label, "Levels"))
  for (const level of LEVELS) {
    group.appendChild(
      createButton({
        label: String(level),
        action: `level-${level}`,
        title: `Show ${pluralize(level, "level")}`,
        onClick: () => {
          tree.showLevels(level)
        },
      }),
    )
  }
  return group
}

/**
 * Creates the button that switches line wrapping.
 *
 * @param wrap - Whether long lines wrap.
 * @returns The button.
 */
function createWrapButton(wrap: Observable<boolean>): HTMLButtonElement {
  const button = createButton({
    label: "Wrap",
    action: "wrap",
    title: "Wrap long lines",
    onClick: () => {
      wrap.set(!wrap.value)
    },
  })
  wrap.subscribe((wrapping) => {
    setPressed(button, wrapping)
  })
  return button
}
