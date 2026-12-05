import type { Formatter } from "../../language/formatter"
import { xpathOf, xpathStep } from "../../xml/xpath"
import { CLASS } from "../classes"
import type { Component } from "../component"
import { createElement } from "../dom"
import type { Block } from "../tree/block"
import type { TreeView } from "../tree/tree-view"
import { CopyButton } from "./copy-button"

const HINT =
  "Hover a line to see where it sits · click a tag to select it · Alt+click an arrow to fold everything inside"

/** What the status bar needs. */
export interface StatusBarOptions {
  /** The view whose hovered and selected element the bar follows. */
  readonly tree: TreeView
  /** The top-level nodes of the document, where XPaths start. */
  readonly topLevel: ReadonlySet<Node>
  /** Formats the selected element for Copy element. */
  readonly formatter: Formatter<Node>
  /** How long the copy buttons show the outcome, in milliseconds. */
  readonly copyFeedbackMs: number
}

/**
 * The bar at the bottom of the page.
 *
 * @remarks
 * It shows the path of the hovered element, or of the selected one when nothing is
 * hovered, and has buttons that copy the selected element or its XPath.
 */
export class StatusBar implements Component {
  readonly element = createElement("div", CLASS.statusBar)

  readonly #tree: TreeView
  readonly #crumbs = createElement("nav", CLASS.crumbs)
  readonly #copyButtons: readonly CopyButton[]

  /**
   * Creates the status bar and starts following the tree.
   *
   * @param options - The tree, the document and how to copy.
   */
  constructor({ tree, topLevel, formatter, copyFeedbackMs }: StatusBarOptions) {
    this.#tree = tree
    this.#crumbs.setAttribute("aria-label", "Path of the element")
    const selectedElement = (): Element | null => tree.selected.value?.element ?? null
    this.#copyButtons = [
      new CopyButton({
        label: "Copy element",
        action: "copy-element",
        title: "Copy the selected element, formatted",
        feedbackMs: copyFeedbackMs,
        getText: () => {
          const element = selectedElement()
          return element && formatter.format(element)
        },
      }),
      new CopyButton({
        label: "Copy XPath",
        action: "copy-xpath",
        title: "Copy the selected element's path, e.g. /orders/order[2]/items",
        feedbackMs: copyFeedbackMs,
        getText: () => {
          const element = selectedElement()
          return element && xpathOf(element, topLevel)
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
   * Shows the path of the hovered or selected element, and enables the copy buttons when something is selected.
   * A path too long for the bar is scrolled to its end, so the element itself stays visible.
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
   * Creates one step of the path. A click on it selects that element and scrolls to it.
   *
   * @param block - The block of the step.
   * @returns The step, a button.
   */
  #createCrumb(block: Block): HTMLButtonElement {
    const crumb = createElement("button", CLASS.crumb, xpathStep(block.element))
    crumb.type = "button"
    crumb.title = "Select this element"
    const label = block.element.getAttribute("id") ?? block.element.getAttribute("name")
    if (label) crumb.appendChild(createElement("span", CLASS.crumbId, ` ${label}`))
    crumb.addEventListener("click", () => {
      this.#tree.selected.set(block)
      this.#tree.scrollToBlock(block)
    })
    return crumb
  }
}
