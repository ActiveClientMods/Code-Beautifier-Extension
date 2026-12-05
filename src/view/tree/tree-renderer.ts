import type { LineNumbers } from "../../language/formatter"
import type { BlockLayout, Layout, LayoutPolicy } from "../../xml/layout"
import { isElement, isShown, isText } from "../../xml/nodes"
import { XmlWriter } from "../../xml/xml-writer"
import { CLASS } from "../classes"
import { appendSpan, createElement } from "../dom"
import { pluralize } from "../plural"
import { createAttachmentButtons, isAttachment } from "./attachment"
import { type Block, type ChildRenderer, FoldableBlock, LeafBlock } from "./block"
import { DomTokenSink } from "./dom-token-sink"
import type { LongValueSettings } from "./long-values"

const FOLD_TOGGLE_TITLE = "Fold / unfold (Alt+click: everything inside too)"
const VERBATIM_TITLE = 'xml:space="preserve": whitespace inside is shown exactly as in the file'

/** What decides how the tree is drawn. */
export interface RenderOptions {
  /** Decides which elements go on one line. */
  readonly layout: LayoutPolicy
  /** Which values and texts are shortened. */
  readonly longValues: LongValueSettings
  /** The number each line shows, the same as in the text the Copy button gives. */
  readonly lineNumbers: LineNumbers<Node>
}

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
  readonly #lineNumbers: LineNumbers<Node>
  readonly #blockOfView = new WeakMap<Element, Block>()
  readonly #viewOfNode = new WeakMap<Node, HTMLElement>()

  /**
   * Creates a renderer.
   *
   * @param options - The layout, which values are shortened, and the line numbers.
   */
  constructor({ layout, longValues, lineNumbers }: RenderOptions) {
    this.#layout = layout
    this.#longValues = longValues
    this.#lineNumbers = lineNumbers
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
      if (!isElement(node)) setLineNumber(view, this.#lineNumbers.start.get(node))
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
    setLineNumber(openingLine, this.#lineNumbers.start.get(element))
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
    xmlWriter(openingLine, this.#longValues).openingTag(element, { selfClosing: false, wrapAttributes })
    appendSpan(openingLine, "…", CLASS.foldedMore).title = foldedSummary(layout.children)
    xmlWriter(openingLine.appendChild(createElement("span", CLASS.foldedClosingTag))).closingTag(element)
    const childBox = view.appendChild(createElement("div", CLASS.children))
    const closingLine = view.appendChild(createElement("div", [CLASS.line, CLASS.closingLine]))
    setLineNumber(closingLine, this.#lineNumbers.closingLine.get(element))
    xmlWriter(closingLine).closingTag(element)
    const block = new FoldableBlock({ ...parts, childBox, closingLine, childNodes: layout.children, renderer: this })
    childBox.style.setProperty("--depth", String(block.depth + 1))
    return block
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
  if (isElement(node) || !isShown(node)) return null
  const line = createElement("div", CLASS.line)
  xmlWriter(line, longValues).ownLine(node)
  const { parentElement } = node
  if (isText(node) && isAttachment(parentElement)) line.appendChild(createAttachmentButtons(parentElement))
  return line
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
  if (layout.kind === "verbatim") {
    view.classList.add(CLASS.verbatim)
    openingLine.title = VERBATIM_TITLE
  }
  xmlWriter(openingLine, longValues).leaf(element, layout, wrapAttributes)
}

/**
 * Creates an XML writer that draws into a line.
 *
 * @param line - Where the tokens go.
 * @param longValues - Which values and texts are shortened. Without it, nothing is.
 * @returns The writer.
 */
function xmlWriter(line: Element, longValues?: LongValueSettings): XmlWriter {
  return new XmlWriter(new DomTokenSink(line, { longValues }))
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

/**
 * Gives a line and its sub-lines the numbers shown next to them.
 *
 * @param line - The line, already written.
 * @param number - The number of its first line, if it has one.
 */
export function setLineNumber(line: HTMLElement, number: number | undefined): void {
  if (number === undefined) return
  line.dataset["line"] = String(number)
  let next = number
  for (const subLine of line.querySelectorAll<HTMLElement>(`:scope > .${CLASS.subLine}`)) {
    next += 1
    subLine.dataset["line"] = String(next)
  }
}
