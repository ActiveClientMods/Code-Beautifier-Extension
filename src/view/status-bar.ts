import { formatNode } from "../xml/format"
import { xpathOf, xpathStep } from "../xml/xpath"
import { CLASS } from "./classes"
import { copyToClipboard } from "./clipboard"
import { appendButton, createElement } from "./dom"
import { TreeView, type Block } from "./tree-view"

const HINT =
  "Hover a line to see where it sits · click a tag to select it · Alt+click an arrow to fold everything inside"

/**
 * The bar at the bottom of the page.
 *
 * @remarks
 * It shows the path of the hovered element, or of the selected one when nothing is
 * hovered, and has buttons that copy the selected element or its XPath. It also takes
 * care of hovering and selecting in the tree: a click on a tag selects its element,
 * and Escape clears the selection.
 */
export class StatusBar {
  /** The element that holds the bar. */
  readonly element = createElement("div", CLASS.statusBar)

  readonly #tree: TreeView
  readonly #crumbs = createElement("span", CLASS.crumbs)
  readonly #copyButtons: HTMLButtonElement[]
  #hovered: Block | null = null
  #selected: Block | null = null

  constructor(tree: TreeView) {
    this.#tree = tree
    this.element.appendChild(this.#crumbs)
    this.#copyButtons = [
      appendButton(this.element, {
        label: "Copy element",
        title: "Copy the selected element, formatted",
        onClick: (event) => {
          this.#copySelected(event, (block) => formatNode(block.element).join("\n") + "\n")
        },
      }),
      appendButton(this.element, {
        label: "Copy XPath",
        title: "Copy the selected element's path, e.g. /orders/order[2]/items",
        onClick: (event) => {
          this.#copySelected(event, (block) => xpathOf(block.element, tree.topLevel))
        },
      }),
    ]

    tree.element.addEventListener("mouseover", (event) => {
      this.#hover(tree.blockAt(event.target))
    })
    tree.element.addEventListener("mouseleave", () => {
      this.#hover(null)
    })
    tree.element.addEventListener("click", (event) => {
      this.#onTreeClick(event)
    })
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") this.#select(null)
    })
    this.#showPath(null)
  }

  #onTreeClick(event: MouseEvent): void {
    const { target } = event
    const block = this.#tree.blockAt(target)
    if (!block || !(target instanceof Element) || TreeView.isFoldControl(target)) return
    const isOnTag = target.closest(`.${CLASS.openingLine}, .${CLASS.closingLine}`) !== null
    // A click that ends a text selection should not change the selected element.
    if (isOnTag && window.getSelection()?.isCollapsed === true) {
      this.#select(this.#selected === block ? null : block)
    }
  }

  #copySelected(event: MouseEvent, textOf: (block: Block) => string): void {
    if (this.#selected && event.currentTarget instanceof HTMLButtonElement) {
      void copyToClipboard(textOf(this.#selected), event.currentTarget)
    }
  }

  #hover(block: Block | null): void {
    if (block === this.#hovered) return
    this.#hovered?.view.classList.remove(CLASS.hovered)
    this.#hovered = block
    this.#hovered?.view.classList.add(CLASS.hovered)
    this.#showPath(this.#hovered ?? this.#selected)
  }

  #select(block: Block | null): void {
    this.#selected?.view.classList.remove(CLASS.selected)
    this.#selected = block
    this.#selected?.view.classList.add(CLASS.selected)
    this.#showPath(this.#hovered ?? this.#selected)
  }

  #showPath(block: Block | null): void {
    for (const button of this.#copyButtons) button.disabled = !this.#selected
    if (!block) {
      this.#crumbs.replaceChildren(createElement("span", CLASS.hint, HINT))
      return
    }
    this.#crumbs.replaceChildren()
    this.#tree.pathTo(block).forEach((step, i) => {
      if (i > 0) this.#crumbs.appendChild(createElement("span", CLASS.crumbSeparator, "›"))
      this.#crumbs.appendChild(this.#createCrumb(step))
    })
  }

  /** Creates one step of the path. A click on it selects that element and scrolls to it. */
  #createCrumb(block: Block): HTMLElement {
    const crumb = createElement("span", CLASS.crumb, xpathStep(block.element))
    const label = block.element.getAttribute("id") ?? block.element.getAttribute("name")
    if (label) crumb.appendChild(createElement("span", CLASS.crumbId, ` ${label}`))
    crumb.addEventListener("click", () => {
      this.#select(block)
      this.#tree.scrollToBlock(block)
    })
    return crumb
  }
}
