import type { FileStats } from "../../language/language"
import { CLASS } from "../classes"
import type { Component } from "../component"
import { createButton, createDivider, createElement, setPressed } from "../dom"
import { createIcon } from "../icons"
import { withViewTransition } from "../motion"
import type { Observable } from "../observable"
import { pluralize } from "../plural"
import type { TreeView } from "../tree/tree-view"
import type { ViewMode } from "../viewer"
import { CopyButton } from "./copy-button"

const LEVELS = [1, 2, 3, 4, 5] as const

/** What the toolbar shows and controls. */
export interface ToolbarOptions {
  readonly fileName: string
  readonly stats: FileStats
  /** What an entry is called, in the singular and the plural. */
  readonly entryNoun: readonly [string, string]
  /** The search box, shown between the title and the controls. */
  readonly search: Component
  /** The view the fold buttons act on. */
  readonly tree: Pick<TreeView, "showLevels">
  /** Whether the formatted view or the source is shown. */
  readonly mode: Observable<ViewMode>
  /** Whether long lines wrap. */
  readonly wrap: Observable<boolean>
  /** Returns the text the Copy button copies. */
  readonly copyText: () => string
  /** How long the Copy button shows the outcome, in milliseconds. */
  readonly copyFeedbackMs: number
  /** Copies the whole file in another language, or null in languages that have none. */
  readonly copyConverted: ConvertedCopy | null
}

/** Copies the whole file in another language. */
export interface ConvertedCopy {
  /** The name of the other language, such as JSON. */
  readonly name: string
  /** Returns the file in the other language. */
  readonly getText: () => string
  /** Why the file can't be converted, shown on the button while it is off, or null if it can. */
  readonly offBecause: string | null
}

/**
 * The bar at the top of the page.
 *
 * @remarks
 * The file name and its counts on the left. On the right: search, then the switch between
 * the formatted view and the source, folding to a depth, line wrapping and Copy, in YAML and
 * JSON also Copy as JSON or YAML. Controls
 * that only apply to the formatted view are hidden in Source view. In a narrow window the
 * buttons move to a second row together, below the title and search.
 */
export class Toolbar implements Component {
  readonly element = createElement("div", CLASS.toolbar)

  /**
   * Creates the toolbar.
   *
   * @param options - What it shows and controls.
   */
  constructor({
    fileName,
    stats,
    entryNoun,
    search,
    tree,
    mode,
    wrap,
    copyText,
    copyFeedbackMs,
    copyConverted,
  }: ToolbarOptions) {
    const title = createElement("div", CLASS.toolbarTitle)
    const [one, many] = entryNoun
    const statsText = `${pluralize(stats.entries, one, many)} · depth ${stats.depth}`
    const name = createElement("span", CLASS.fileName, fileName)
    name.title = fileName
    const statsElement = createElement("span", CLASS.stats, statsText)
    statsElement.title = `Depth: how many levels of ${many} are nested, the top level counted as level 1`
    title.append(createIcon("file"), name, statsElement)

    const controls = createElement("div", CLASS.toolbarControls)
    controls.append(
      createViewSwitch(mode),
      createDivider(CLASS.formattedOnly),
      createFoldButtons(tree),
      createDivider(),
      createWrapButton(wrap),
      createCopyButtons(copyText, copyConverted, copyFeedbackMs),
    )
    this.element.append(title, search.element, controls)
    mode.subscribe((current) => {
      this.element.classList.toggle(CLASS.toolbarInSource, current === "source")
    })
  }
}

/**
 * Creates Copy, and before it Copy as JSON or YAML where the language has another. They wrap
 * to a new row together.
 *
 * @param copyText - Returns the text Copy copies.
 * @param copyConverted - Copies the file in another language, or null.
 * @param feedbackMs - How long the buttons show the outcome, in milliseconds.
 * @returns The buttons, in a group.
 */
function createCopyButtons(
  copyText: () => string,
  copyConverted: ConvertedCopy | null,
  feedbackMs: number,
): HTMLElement {
  const group = createElement("span", CLASS.copyGroup)
  if (copyConverted) {
    const { name, getText, offBecause } = copyConverted
    const button = new CopyButton({
      label: `Copy as ${name}`,
      action: "copy-file-converted",
      title: offBecause ?? `Copy the whole file as ${name}`,
      feedbackMs,
      getText,
    })
    button.disabled = offBecause !== null
    group.appendChild(button.element)
  }
  group.appendChild(
    new CopyButton({
      label: "Copy",
      action: "copy",
      title: "Copy the whole file (formatted, or as-is in Source view)",
      variant: "outline",
      feedbackMs,
      getText: copyText,
    }).element,
  )
  return group
}

/**
 * Creates the switch between the formatted view and the source.
 *
 * @param mode - The view mode it switches and shows.
 * @returns The segmented control.
 */
function createViewSwitch(mode: Observable<ViewMode>): HTMLElement {
  const formatted = createButton({
    label: "Formatted",
    action: "view-formatted",
    title: "Highlighted, indented and foldable",
    onClick: () => {
      switchView(mode, "formatted")
    },
  })
  const source = createButton({
    label: "Source",
    action: "view-source",
    title: "The XML as the browser read it, unformatted",
    onClick: () => {
      switchView(mode, "source")
    },
  })
  mode.subscribe((current) => {
    setPressed(formatted, current === "formatted")
    setPressed(source, current === "source")
  })
  const group = createElement("span", CLASS.segmented)
  group.setAttribute("role", "group")
  group.setAttribute("aria-label", "View")
  group.append(formatted, source)
  return group
}

/**
 * Switches to another view with a cross-fade. Does nothing if that view is already shown.
 *
 * @param mode - The current view mode.
 * @param next - The view to show.
 */
function switchView(mode: Observable<ViewMode>, next: ViewMode): void {
  if (mode.value === next) return
  withViewTransition(() => {
    mode.set(next)
  })
}

/**
 * Creates the buttons that fold the whole file to a depth: Collapse all, levels 1 to 5 and
 * Expand all, from shallow to deep.
 *
 * @param tree - The view they fold.
 * @returns The button group.
 */
function createFoldButtons(tree: Pick<TreeView, "showLevels">): HTMLElement {
  const group = createElement("span", [CLASS.buttonGroup, CLASS.formattedOnly])
  group.setAttribute("role", "group")
  group.setAttribute("aria-label", "Fold to depth")
  group.appendChild(
    createButton({
      label: "Collapse all",
      action: "collapse-all",
      icon: "collapseAll",
      iconOnly: true,
      onClick: () => {
        tree.showLevels(0)
      },
    }),
  )
  for (const level of LEVELS) {
    const description = level === 1 ? "Unfold the top level only" : `Unfold the top ${String(level)} levels`
    const button = createButton({
      label: String(level),
      action: `level-${level}`,
      title: description,
      onClick: () => {
        tree.showLevels(level)
      },
    })
    button.setAttribute("aria-label", description)
    group.appendChild(button)
  }
  group.appendChild(
    createButton({
      label: "Expand all",
      action: "expand-all",
      icon: "expandAll",
      iconOnly: true,
      onClick: () => {
        tree.showLevels(Infinity)
      },
    }),
  )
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
    label: "Wrap long lines",
    action: "wrap",
    icon: "wrap",
    iconOnly: true,
    onClick: () => {
      wrap.set(!wrap.value)
    },
  })
  wrap.subscribe((wrapping) => {
    setPressed(button, wrapping)
  })
  return button
}
