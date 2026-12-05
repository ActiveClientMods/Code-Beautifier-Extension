import type { Formatter } from "../../language/formatter"
import { CLASS } from "../classes"
import type { Component } from "../component"
import { createElement } from "../dom"
import type { Block } from "../tree/block"
import type { TreeView } from "../tree/tree-view"
import { CopyButton } from "./copy-button"

const HINT =
  "Hover a line to see where it sits · click a line to select it · Alt+click an arrow to fold everything inside"

/**
 * What the status bar needs.
 *
 * @typeParam N - The type of the nodes.
 */
export interface StatusBarOptions<N extends object> {
  /** The view whose hovered and selected entry the bar follows. Its syntax writes the paths. */
  readonly tree: TreeView<N>
  /** Formats the selected entry for Copy element. */
  readonly formatter: Formatter<N>
  /** How long the copy buttons show the outcome, in milliseconds. */
  readonly copyFeedbackMs: number
}

/**
 * The bar at the bottom of the page.
 *
 * @remarks
 * It shows the path of the hovered entry, or of the selected one when nothing is
 * hovered, and has buttons that copy the selected entry or its path.
 *
 * @typeParam N - The type of the nodes.
 */
export class StatusBar<N extends object> implements Component {
  readonly element = createElement("div", CLASS.statusBar)

  readonly #tree: TreeView<N>
  readonly #crumbs = createElement("nav", CLASS.crumbs)
  readonly #copyButtons: readonly CopyButton[]

  /**
   * Creates the status bar and starts following the tree.
   *
   * @param options - The tree and how to copy.
   */
  constructor({ tree, formatter, copyFeedbackMs }: StatusBarOptions<N>) {
    this.#tree = tree
    const { paths } = tree.syntax
    const [noun] = tree.syntax.entryNoun
    this.#crumbs.setAttribute("aria-label", `Path of the ${noun}`)
    const selected = (): N | null => tree.selected.value?.node ?? null
    this.#copyButtons = [
      new CopyButton({
        label: `Copy ${noun}`,
        action: "copy-element",
        title: `Copy the selected ${noun}, formatted`,
        feedbackMs: copyFeedbackMs,
        getText: () => {
          const node = selected()
          return node && formatter.format(node)
        },
      }),
      new CopyButton({
        label: `Copy ${paths.name}`,
        action: "copy-path",
        title: `Copy the selected ${noun}'s path, e.g. ${paths.example}`,
        feedbackMs: copyFeedbackMs,
        getText: () => {
          const node = selected()
          return node && paths.pathOf(node)
        },
      }),
    ]
    this.element.append(this.#crumbs, ...this.#copyButtons.map((button) => button.element))
    tree.hovered.subscribe(() => {
      this.#render()
    })
    tree.selected.subscribe(() => {
      this.#render()
    })
  }

  /**
   * Shows the path of the hovered or selected entry, and enables the copy buttons when something is selected.
   * A path too long for the bar is scrolled to its end, so the entry itself stays visible.
   */
  #render(): void {
    const selected = this.#tree.selected.value
    for (const button of this.#copyButtons) button.disabled = !selected
    const block = this.#tree.hovered.value ?? selected
    if (!block) {
      this.#crumbs.replaceChildren(createElement("span", CLASS.hint, HINT))
      return
    }
    this.#crumbs.replaceChildren()
    block.path.forEach((step, i) => {
      if (i > 0) this.#crumbs.appendChild(createElement("span", CLASS.crumbSeparator, "/")).ariaHidden = "true"
      this.#crumbs.appendChild(this.#createCrumb(step))
    })
    this.#crumbs.scrollLeft = this.#crumbs.scrollWidth
  }

  /**
   * Creates one step of the path. A click on it selects that entry and scrolls to it.
   *
   * @param block - The block of the step.
   * @returns The step, a button.
   */
  #createCrumb(block: Block<N>): HTMLButtonElement {
    const { text, label } = this.#tree.syntax.paths.stepOf(block.node)
    const crumb = createElement("button", CLASS.crumb, text)
    crumb.type = "button"
    crumb.title = `Select this ${this.#tree.syntax.entryNoun[0]}`
    if (label) crumb.appendChild(createElement("span", CLASS.crumbId, ` ${label}`))
    crumb.addEventListener("click", () => {
      this.#tree.selected.set(block)
      this.#tree.scrollToBlock(block)
    })
    return crumb
  }
}
