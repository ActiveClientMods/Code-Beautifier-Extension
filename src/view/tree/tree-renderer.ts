import { escapeText } from "../../xml/escape"
import type { BlockLayout, Layout, LayoutPolicy } from "../../xml/layout"
import { isElement, visitNode } from "../../xml/nodes"
import { dedentLines, displayLines } from "../../xml/whitespace"
import { CLASS } from "../classes"
import { appendSpan, createElement } from "../dom"
import { pluralize } from "../plural"
import { createAttachmentButtons, isAttachment } from "./attachment"
import { type Block, type ChildRenderer, FoldableBlock, LeafBlock } from "./block"
import { DomMarkupWriter } from "./dom-markup-writer"
import type { LongValueSettings } from "./long-values"

const FOLD_TOGGLE_TITLE = "Fold / unfold (Alt+click: everything inside too)"
const VERBATIM_TITLE = 'xml:space="preserve": whitespace inside is shown exactly as in the file'

/**
 * Builds the DOM of the tree: one block per element and one line per other node.
 *
 * @remarks
 * It also remembers which DOM belongs to which XML node and which block, so the tree can
 * find the block under the mouse and the line that shows a search match.
 */
export class TreeRenderer implements ChildRenderer {
  readonly #layout: LayoutPolicy
  readonly #longValues: LongValueSettings
  readonly #blockOfView = new WeakMap<Element, Block>()
  readonly #viewOfNode = new WeakMap<Node, HTMLElement>()

  /**
   * Creates a renderer.
   *
   * @param layout - Decides which elements go on one line.
   * @param longValues - Which values and texts are shortened.
   */
  constructor(layout: LayoutPolicy, longValues: LongValueSettings) {
    this.#layout = layout
    this.#longValues = longValues
  }

  /**
   * Draws nodes at the end of a container.
   *
   * @param nodes - The nodes to draw.
   * @param container - Where their views go.
   * @param parent - The block the nodes are children of, or null at the top level.
   * @returns The blocks of the elements among the nodes.
   */
  drawNodes(nodes: readonly Node[], container: Element, parent: FoldableBlock | null): Block[] {
    const fragment = document.createDocumentFragment()
    const blocks: Block[] = []
    for (const node of nodes) {
      const view = isElement(node) ? this.#drawElement(node, parent).view : drawLine(node, this.#longValues)
      if (!view) continue
      this.#viewOfNode.set(node, view)
      fragment.appendChild(view)
      const block = this.#blockOfView.get(view)
      if (block) blocks.push(block)
    }
    container.appendChild(fragment)
    return blocks
  }

  /**
   * Draws the shown children of a block into its child box.
   *
   * @param block - The block.
   * @returns The blocks of the child elements.
   */
  drawChildren(block: FoldableBlock): Block[] {
    return this.drawNodes(block.childNodes, block.childBox, block)
  }

  /**
   * Returns the block whose view is the given element.
   *
   * @param view - The `div` of a block.
   * @returns The block, if the element is the view of one.
   */
  blockOfView(view: Element): Block | undefined {
    return this.#blockOfView.get(view)
  }

  /**
   * Returns the view drawn for an XML node.
   *
   * @param node - The node.
   * @returns The block's `div` or the line, if the node is drawn.
   */
  viewOfNode(node: Node): HTMLElement | undefined {
    return this.#viewOfNode.get(node)
  }

  /**
   * Draws an element as a block.
   *
   * @param element - The element.
   * @param parent - The block of its parent, or null at the top level.
   * @returns The block.
   */
  #drawElement(element: Element, parent: FoldableBlock | null): Block {
    const view = createElement("div", CLASS.element)
    const openingLine = view.appendChild(createElement("div", [CLASS.line, CLASS.openingLine]))
    const layout = this.#layout.layoutOf(element)
    const wrapAttributes = this.#layout.wrapsAttributes(element)
    let block: Block
    if (layout.kind === "block") {
      block = this.#drawFoldable({ element, parent, view, openingLine }, layout, wrapAttributes)
    } else {
      view.classList.add(CLASS.leaf)
      drawLeaf({ view, openingLine, element }, layout, wrapAttributes, this.#longValues)
      block = new LeafBlock({ element, parent, view, openingLine })
    }
    this.#blockOfView.set(view, block)
    return block
  }

  /**
   * Draws an element whose children go on their own lines. It starts folded, with its
   * children not drawn yet.
   *
   * @param parts - The element, its parent block, its view and its opening line.
   * @param layout - The element's layout, which lists the children shown.
   * @param wrapAttributes - Whether each attribute goes on a line of its own.
   * @returns The block.
   */
  #drawFoldable(
    parts: Pick<FoldableBlock, "element" | "parent" | "view" | "openingLine">,
    layout: BlockLayout,
    wrapAttributes: boolean,
  ): FoldableBlock {
    const { element, view, openingLine } = parts
    view.classList.add(CLASS.folded)
    openingLine.appendChild(createElement("span", CLASS.foldToggle)).title = FOLD_TOGGLE_TITLE
    new DomMarkupWriter(openingLine, this.#longValues).openingTag(element, { selfClosing: false, wrapAttributes })
    appendSpan(openingLine, "…", CLASS.foldedMore).title = foldedSummary(layout.children)
    new DomMarkupWriter(openingLine.appendChild(createElement("span", CLASS.foldedClosingTag))).closingTag(element)
    const childBox = view.appendChild(createElement("div", CLASS.children))
    const closingLine = view.appendChild(createElement("div", [CLASS.line, CLASS.closingLine]))
    new DomMarkupWriter(closingLine).closingTag(element)
    return new FoldableBlock({ ...parts, childBox, closingLine, childNodes: layout.children, renderer: this })
  }
}

/**
 * Draws a node that is not an element as a line of its own. A text that holds an embedded
 * file gets buttons to open and save it.
 *
 * @param node - The node.
 * @param longValues - Which texts are shortened.
 * @returns The line, or null for nodes that are not shown.
 */
function drawLine(node: Node, longValues: LongValueSettings): HTMLElement | null {
  const line = (className: string | readonly string[], write: (writer: DomMarkupWriter) => void): HTMLElement => {
    const element = createElement("div", className)
    write(new DomMarkupWriter(element, longValues))
    return element
  }
  return visitNode<HTMLElement | null>(node, {
    text: (text) => {
      const textLine = line([CLASS.line, CLASS.textLine], (writer) => {
        writer.escaped(displayLines(text.data).map(escapeText).join("\n"), "text")
      })
      const { parentElement } = text
      if (isAttachment(parentElement)) textLine.appendChild(createAttachmentButtons(parentElement))
      return textLine
    },
    cdata: (cdata) =>
      line(CLASS.line, (writer) => {
        writer.cdata(cdata.data)
      }),
    comment: (comment) =>
      line(CLASS.line, (writer) => {
        writer.comment(dedentLines(comment.data).join("\n"))
      }),
    processingInstruction: (instruction) =>
      line(CLASS.line, (writer) => {
        writer.processingInstruction(instruction)
      }),
    doctype: (doctype) =>
      line(CLASS.line, (writer) => {
        writer.doctype(doctype)
      }),
    element: () => null,
    other: () => null,
  })
}

/**
 * Draws an element that fits on its opening line.
 *
 * @param parts - The block's `div`, the line to draw into and the element.
 * @param layout - The element's layout.
 * @param wrapAttributes - Whether each attribute goes on a line of its own.
 * @param longValues - Which values and texts are shortened.
 */
function drawLeaf(
  { view, openingLine, element }: Pick<LeafBlock, "view" | "openingLine" | "element">,
  layout: Exclude<Layout, BlockLayout>,
  wrapAttributes: boolean,
  longValues: LongValueSettings,
): void {
  const writer = new DomMarkupWriter(openingLine, longValues)
  switch (layout.kind) {
    case "verbatim":
      view.classList.add(CLASS.verbatim)
      openingLine.title = VERBATIM_TITLE
      writer.verbatim(element)
      return
    case "empty":
      writer.openingTag(element, { selfClosing: true, wrapAttributes })
      return
    case "inline":
      writer.openingTag(element, { selfClosing: false, wrapAttributes })
      writer.inlineText(layout)
      writer.closingTag(element)
  }
}

/**
 * Returns the tooltip of the `…` shown in place of folded children.
 *
 * @param children - The children that are shown when unfolded.
 * @returns For example "3 child elements (click to unfold)".
 */
function foldedSummary(children: readonly Node[]): string {
  const elements = children.filter(isElement).length
  const others = children.length - elements
  const otherNodes = others ? `, ${pluralize(others, "other node")}` : ""
  return `${pluralize(elements, "child element")}${otherNodes} (click to unfold)`
}
