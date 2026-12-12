import type { LineNumbers } from "../../formats/core/formatter";
import type { Shape, Syntax } from "../../formats/core/syntax";
import { CLASS } from "../classes";
import { appendSpan, createElement } from "../dom";
import { m } from "../../paraglide/messages";
import { AttachmentUrls, createAttachmentButtons } from "./attachment";
import { type Block, type BlockParts, type ChildRenderer, FoldableBlock, LeafBlock } from "./block";
import { DomTokenSink } from "./dom-token-sink";
import { LazyDrawing } from "./lazy-drawing";
import type { LongValueSettings } from "./long-values";

/**
 * How many siblings are grouped into one chunk. The browser skips laying out, painting and
 * hit testing the chunks that are off screen.
 */
const CHUNK_SIZE = 50;

/**
 * How many views of a long list of siblings are written at once, a few screens' worth. The
 * lines of the rest get their text once they come near the screen.
 */
const WRITTEN_AT_ONCE = 2 * CHUNK_SIZE;

/**
 * What decides how the tree is drawn.
 *
 * @typeParam N - The type of the nodes.
 */
export interface RenderOptions<N extends object> {
  /** How the nodes are laid out and written. */
  readonly syntax: Syntax<N>;
  /** Which values and texts are shortened. */
  readonly longValues: LongValueSettings;
  /** Whether shortened values show only their badge at first. */
  readonly hideLongValues?: boolean;
  /** The number each line shows, the same as in the text the Copy button gives. */
  readonly lineNumbers: LineNumbers<N>;
  /** Stops drawing what waits and listening to the window, once the view is closed. */
  readonly signal?: AbortSignal;
}

/**
 * Builds the DOM of the tree: one block per entry and one line per other node.
 *
 * @remarks
 * It also remembers which DOM belongs to which node and which block, so the tree can find
 * the block under the mouse and the line that shows a search match.
 *
 * @typeParam N - The type of the nodes.
 */
export class TreeRenderer<N extends object> implements ChildRenderer<N> {
  readonly #syntax: Syntax<N>;
  readonly #longValues: LongValueSettings;
  readonly #lineNumbers: LineNumbers<N>;
  readonly #blockOfView = new WeakMap<Element, Block<N>>();
  readonly #viewOfNode = new WeakMap<N, HTMLElement>();
  readonly #lazy: LazyDrawing<N>;
  #hideLongValues: boolean;
  /** Writes the lines of each view that holds a shortened value again, by the view. */
  readonly #shortenedViews = new Map<HTMLElement, () => void>();
  /** How many values were shortened so far, which tells whether writing a view shortened any. */
  #shortenedCount = 0;
  /** The object URLs of the attachments, released with the view. */
  readonly #attachmentUrls: AttachmentUrls;

  /**
   * Creates a renderer.
   *
   * @param options - The syntax, which values are shortened and how, and the line numbers.
   * @param tree - The element the tree is drawn into.
   */
  constructor(
    { syntax, longValues, hideLongValues = false, lineNumbers, signal }: RenderOptions<N>,
    tree: HTMLElement,
  ) {
    this.#syntax = syntax;
    this.#longValues = longValues;
    this.#hideLongValues = hideLongValues;
    this.#lineNumbers = lineNumbers;
    this.#lazy = new LazyDrawing(tree, signal);
    this.#attachmentUrls = new AttachmentUrls(signal);
  }

  /**
   * Shows shortened values with their start or as their badge alone, from now on and in every
   * line already written.
   *
   * @remarks
   * Only the lines that hold a shortened value are written again. Lines not written yet, and
   * the children of blocks not drawn yet, are written the new way when their time comes.
   *
   * @param hide - Whether shortened values show only their badge.
   */
  setHideLongValues(hide: boolean): void {
    if (hide === this.#hideLongValues) return;
    this.#hideLongValues = hide;
    for (const rewrite of [...this.#shortenedViews.values()]) rewrite();
  }

  /**
   * Draws nodes at the end of a container.
   *
   * @param nodes - The nodes to draw.
   * @param container - Where their views go.
   * @param parent - The block the nodes are children of, or null at the top level.
   * @returns The blocks of the entries among the nodes.
   */
  drawNodes(nodes: readonly N[], container: Element, parent: FoldableBlock<N> | null): Block<N>[] {
    const views: HTMLElement[] = [];
    const blocks: Block<N>[] = [];
    const isLong = nodes.length > WRITTEN_AT_ONCE;
    for (const node of nodes) {
      const write: WriteLines = (view, lines, writeLines) => {
        const tracked = (): void => {
          this.#writeTracked(view, lines, writeLines);
        };
        if (isLong && views.length >= WRITTEN_AT_ONCE) this.#lazy.writeLater(view, tracked);
        else tracked();
      };
      const shape = this.#syntax.shapeOf(node);
      if (shape.kind === "line") {
        const line = this.#drawLine(node, write);
        this.#viewOfNode.set(node, line);
        views.push(line);
        continue;
      }
      const block = this.#drawEntry(node, shape, parent, write);
      this.#viewOfNode.set(node, block.view);
      views.push(block.view);
      blocks.push(block);
    }
    container.appendChild(chunked(views));
    return blocks;
  }

  /**
   * Draws the shown children of a block into its child box.
   *
   * @param block - The block.
   * @returns The blocks of the child entries.
   */
  drawChildren(block: FoldableBlock<N>): Block<N>[] {
    return this.drawNodes(block.childNodes, block.childBox, block);
  }

  /**
   * Tells whether a block may be on screen soon, so its children should be drawn now.
   *
   * @param block - The block.
   * @returns False if the block is in a part of the page the browser skips for being far off screen.
   */
  isNearScreen(block: FoldableBlock<N>): boolean {
    return this.#lazy.isNearScreen(block);
  }

  /**
   * Holds the place of a block's children until they are drawn.
   *
   * @param block - The block, unfolded but with its children not drawn.
   * @param levels - How many levels are unfolded, counting the block's own.
   */
  drawLater(block: FoldableBlock<N>, levels: number): void {
    this.#lazy.hold(block, this.#linesOf(block.childNodes, levels - 1));
  }

  /**
   * Replaces the chunks inside an element with new ones that guess their height again.
   *
   * @remarks
   * While a chunk is off screen, the browser uses the height it had when it was last on screen.
   * Folding or unfolding many blocks at once changes chunks that are off screen, and their old
   * heights would make the page jump once they come into view. A new chunk has no remembered
   * height, so its height is guessed from the lines it shows until it is on screen again.
   *
   * @param root - The element, such as the tree or a block that was unfolded with everything inside.
   */
  renewChunks(root: Element): void {
    for (const old of root.querySelectorAll(`.${CLASS.chunk}`)) {
      const chunk = createElement("div", CLASS.chunk);
      const waiting = Array.from(old.querySelectorAll<HTMLElement>(SHOWN_PLACEHOLDERS), (placeholder) =>
        Number(placeholder.style.getPropertyValue("--lines")),
      );
      const lines = old.querySelectorAll(SHOWN_LINES).length + waiting.reduce((sum, count) => sum + count, 0);
      chunk.style.setProperty("--chunk-lines", String(lines));
      chunk.append(...old.childNodes);
      old.replaceWith(chunk);
      this.#lazy.replace(old, chunk);
    }
  }

  /**
   * Returns the block whose view is the given element.
   *
   * @param view - The `div` of a block.
   * @returns The block, if the element is the view of one.
   */
  blockOfView(view: Element): Block<N> | undefined {
    this.#lazy.writeNow(view);
    return this.#blockOfView.get(view);
  }

  /**
   * Returns the view drawn for a node.
   *
   * @param node - The node.
   * @returns The block's `div` or the line, if the node is drawn.
   */
  viewOfNode(node: N): HTMLElement | undefined {
    const view = this.#viewOfNode.get(node);
    if (view) this.#lazy.writeNow(view);
    return view;
  }

  /**
   * Draws a node that is not an entry as a line of its own. A line that holds an embedded
   * file gets buttons to open and save it.
   *
   * @param node - The node.
   * @param write - Writes the text of the line, now or later.
   * @returns The line.
   */
  #drawLine(node: N, write: WriteLines): HTMLElement {
    const line = createElement("div", CLASS.line);
    const number = this.#lineNumbers.start.get(node);
    setLineNumber(line, number);
    write(line, [line], () => {
      this.#syntax.writeLine(node, this.#sink(line));
      const attachment = this.#syntax.attachmentOf?.(node);
      if (attachment) line.appendChild(createAttachmentButtons(attachment, this.#attachmentUrls));
      setLineNumber(line, number);
    });
    return line;
  }

  /**
   * Draws an entry as a block.
   *
   * @param node - The entry.
   * @param shape - Its shape.
   * @param parent - The block of its parent, or null at the top level.
   * @param write - Writes the text of its lines, now or later.
   * @returns The block.
   */
  #drawEntry(
    node: N,
    shape: Exclude<Shape<N>, { kind: "line" }>,
    parent: FoldableBlock<N> | null,
    write: WriteLines,
  ): Block<N> {
    const view = createElement("div", CLASS.element);
    const openingLine = view.appendChild(createElement("div", [CLASS.line, CLASS.openingLine]));
    const number = this.#lineNumbers.start.get(node);
    setLineNumber(openingLine, number);
    const parts = { node, parent, view, openingLine };
    let block: Block<N>;
    if (shape.kind === "block") {
      block = this.#drawFoldable(parts, shape.children, write);
    } else {
      view.classList.add(CLASS.leaf);
      write(view, [openingLine], () => {
        const reason = this.#syntax.verbatimReason?.(node);
        if (reason) {
          view.classList.add(CLASS.verbatim);
          openingLine.title = reason;
        }
        this.#syntax.writeLine(node, this.#sink(openingLine));
        setLineNumber(openingLine, number);
      });
      block = new LeafBlock(parts);
    }
    this.#blockOfView.set(view, block);
    return block;
  }

  /**
   * Draws an entry whose children go on their own lines. It starts folded, with its
   * children not drawn yet.
   *
   * @param parts - The entry, its parent block, its view and its first line.
   * @param children - The children shown when it is unfolded.
   * @param write - Writes the text of its lines, now or later.
   * @returns The block.
   */
  #drawFoldable(parts: BlockParts<N>, children: readonly N[], write: WriteLines): FoldableBlock<N> {
    const { node, view, openingLine } = parts;
    const syntax = this.#syntax;
    view.classList.add(CLASS.folded);
    const childBox = view.appendChild(createElement("div", CLASS.children));
    const closingLine = syntax.writeClosingLine
      ? view.appendChild(createElement("div", [CLASS.line, CLASS.closingLine]))
      : null;
    const closingNumber = this.#lineNumbers.closingLine.get(node);
    if (closingLine) setLineNumber(closingLine, closingNumber);
    write(view, [openingLine, closingLine], () => {
      openingLine.appendChild(createElement("span", CLASS.foldToggle)).title = m.foldToggle();
      syntax.writeLine(node, this.#sink(openingLine));
      appendSpan(openingLine, "…", CLASS.foldedMore).title = foldedSummary(children, syntax);
      setLineNumber(openingLine, this.#lineNumbers.start.get(node));
      if (closingLine && syntax.writeClosingLine) {
        const foldedClosing = openingLine.appendChild(createElement("span", CLASS.foldedClosingTag));
        syntax.writeClosingLine(node, new DomTokenSink(foldedClosing));
        syntax.writeClosingLine(node, new DomTokenSink(closingLine));
        setLineNumber(closingLine, closingNumber);
      }
    });
    const block = new FoldableBlock({ ...parts, childBox, closingLine, childNodes: children, renderer: this });
    childBox.style.setProperty("--depth", String(block.depth + 1));
    return block;
  }

  /**
   * Counts about how many lines nodes take, not counting the sub-lines of long lines.
   *
   * @param nodes - The nodes.
   * @param levels - How many levels are unfolded, counting the nodes' own.
   * @returns The number of lines.
   */
  #linesOf(nodes: readonly N[], levels: number): number {
    let lines = 0;
    for (const node of nodes) {
      const shape = this.#syntax.shapeOf(node);
      lines += 1;
      if (shape.kind === "block" && levels > 0) {
        lines += this.#linesOf(shape.children, levels - 1) + (this.#syntax.writeClosingLine ? 1 : 0);
      }
    }
    return lines;
  }

  /**
   * Writes the lines of a view, and remembers how to write them again if they hold a shortened
   * value, so they can follow when long values are hidden or shown.
   *
   * @param view - The view, a block's `div` or a line.
   * @param lines - The lines `writeLines` writes into, which are emptied before writing again.
   * @param writeLines - Writes the text of the lines.
   */
  #writeTracked(view: HTMLElement, lines: readonly (HTMLElement | null)[], writeLines: () => void): void {
    const before = this.#shortenedCount;
    writeLines();
    if (this.#shortenedCount === before) return;
    this.#shortenedViews.set(view, () => {
      for (const line of lines) line?.replaceChildren();
      this.#writeTracked(view, lines, writeLines);
    });
  }

  /**
   * Creates a sink that draws into a line and shortens long values.
   *
   * @param line - The line.
   * @returns The sink.
   */
  #sink(line: Element): DomTokenSink {
    return new DomTokenSink(line, {
      longValues: this.#longValues,
      hideLongValues: this.#hideLongValues,
      onShorten: () => {
        this.#shortenedCount++;
      },
    });
  }
}

/**
 * Writes the text of a view's lines, at once or once the view comes near the screen.
 *
 * @param view - The view, a block's `div` or a line.
 * @param lines - The lines the text goes into.
 * @param writeLines - Writes the text.
 */
type WriteLines = (view: HTMLElement, lines: readonly (HTMLElement | null)[], writeLines: () => void) => void;

/**
 * Returns the tooltip of the `…` shown in place of folded children.
 *
 * @param children - The children that are shown when unfolded.
 * @param syntax - Tells entries from other lines, and what entries are called.
 * @returns For example "3 child elements (click to unfold)".
 */
function foldedSummary<N extends object>(children: readonly N[], syntax: Syntax<N>): string {
  const entries = children.filter((child) => syntax.shapeOf(child).kind !== "line").length;
  const others = children.length - entries;
  const childText = m.foldedChildren({ count: entries, kind: syntax.entryKind });
  return others
    ? m.foldedSummaryWithOthers({ children: childText, others: m.foldedOtherLines({ count: others }) })
    : m.foldedSummary({ children: childText });
}

/**
 * Puts views into a fragment, in chunks of {@link CHUNK_SIZE} when there are more.
 *
 * @remarks
 * A chunk's height while the browser skips it is a guess of one line per view, which is right
 * for blocks that were just drawn, because they start folded. Once a chunk was on screen, the
 * browser remembers its real height.
 *
 * @param views - The views of sibling nodes, in order.
 * @returns The fragment.
 */
function chunked(views: readonly HTMLElement[]): DocumentFragment {
  const fragment = document.createDocumentFragment();
  if (views.length <= CHUNK_SIZE) {
    fragment.append(...views);
    return fragment;
  }
  for (let start = 0; start < views.length; start += CHUNK_SIZE) {
    const part = views.slice(start, start + CHUNK_SIZE);
    const chunk = fragment.appendChild(createElement("div", CLASS.chunk));
    chunk.style.setProperty("--chunk-lines", String(part.length));
    chunk.append(...part);
  }
  return fragment;
}

/** Hidden by folding: the children and closing line of a folded block, and all inside them. */
const NOT_FOLDED_AWAY = `:not(.${CLASS.folded} > :is(.${CLASS.children}, .${CLASS.closingLine}), .${CLASS.folded} > .${CLASS.children} *)`;

/** The lines and sub-lines that folding does not hide. */
const SHOWN_LINES = `:is(.${CLASS.line}, .${CLASS.subLine})${NOT_FOLDED_AWAY}`;

/** The placeholders of children not drawn yet that folding does not hide. */
const SHOWN_PLACEHOLDERS = `.${CLASS.placeholder}${NOT_FOLDED_AWAY}`;

/**
 * Gives a line and its sub-lines the numbers shown next to them.
 *
 * @param line - The line, already written.
 * @param number - The number of its first line, if it has one.
 */
function setLineNumber(line: HTMLElement, number: number | undefined): void {
  if (number === undefined) return;
  line.dataset["line"] = String(number);
  let next = number;
  for (const subLine of line.querySelectorAll<HTMLElement>(`:scope > .${CLASS.subLine}`)) {
    next += 1;
    subLine.dataset["line"] = String(next);
  }
}
