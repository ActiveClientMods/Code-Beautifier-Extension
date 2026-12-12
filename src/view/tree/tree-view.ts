import type { LineNumbers } from "../../formats/core/formatter";
import type { ParseError } from "../../formats/core/language";
import type { Syntax } from "../../formats/core/syntax";
import { m } from "../../paraglide/messages";
import { CLASS } from "../classes";
import type { Component } from "../component";
import { createElement } from "../dom";
import { arriveAt, revealIn } from "../motion";
import { Observable } from "../observable";
import { type Block, FoldableBlock, isFoldable } from "./block";
import { lineAt } from "./line-at";
import { expandLongValue } from "./long-values";
import { firstShownChild, lastShownIn, nextBlock, previousBlock, shownBlockOf } from "./navigation";
import type { Fold } from "./shown-lines";
import { type RenderOptions, TreeRenderer } from "./tree-renderer";
import { getLog } from "../../log/logging";
import { timed } from "../../log/timing";

/** The logger of folding. */
const log = getLog("view", "tree");

/**
 * The beautified, foldable view of a file.
 *
 * @remarks
 * It handles every click and hover inside it: arrows and `…` badges fold, badges of shortened
 * values show the rest, and a click on the first or last line of an entry selects it. The
 * hovered and the selected block are {@link Observable} values, so other parts of the page,
 * like the status bar, can follow them.
 *
 * It can be focused, and then the keys move the selection: the arrow keys up and down go from
 * entry to entry, right unfolds or goes into an entry, left folds or goes out to the parent,
 * Home and End go to the first and last entry, and Enter folds or unfolds (with Alt, everything
 * inside too).
 *
 * @typeParam N - The type of the nodes.
 */
export class TreeView<N extends object = object> implements Component {
  readonly element: HTMLElement = createElement("div", CLASS.tree);
  /** The block under the mouse pointer. */
  readonly hovered = new Observable<Block<N> | null>(null);
  /** The block that was clicked last. */
  readonly selected = new Observable<Block<N> | null>(null);
  /** How the nodes are laid out and written. */
  readonly syntax: Syntax<N>;
  /** Where each entry is in the formatted file, as the line numbers show it. */
  readonly lineNumbers: LineNumbers<N>;

  readonly #renderer: TreeRenderer<N>;
  readonly #topBlocks: readonly Block<N>[];

  /**
   * Draws a file. Every entry starts folded.
   *
   * @param nodes - The top-level nodes of the file.
   * @param options - The syntax, which values are shortened and how, and the line numbers.
   */
  constructor(nodes: readonly N[], options: RenderOptions<N>) {
    this.syntax = options.syntax;
    this.lineNumbers = options.lineNumbers;
    this.#renderer = new TreeRenderer(options, this.element);
    this.element.style.setProperty("--line-number-width", `${String(options.lineNumbers.count).length.toString()}ch`);
    this.#topBlocks = this.#renderer.drawNodes(nodes, this.element, null);
    this.element.tabIndex = 0;

    this.element.addEventListener("click", (event) => {
      this.#onClick(event);
    });
    this.element.addEventListener("keydown", (event) => {
      this.#onKeyDown(event);
    });
    this.element.addEventListener("pointerdown", () => {
      this.element.classList.remove(CLASS.keyboard);
    });
    // Tabbing into the tree selects an entry in view, so the keys have a place to start from
    this.element.addEventListener("focus", () => {
      if (this.selected.value || !this.element.matches(":focus-visible")) return;
      this.element.classList.add(CLASS.keyboard);
      this.selected.set(this.#blockInView());
    });
    this.element.addEventListener("mouseover", (event) => {
      this.hovered.set(this.blockAt(event.target));
    });
    this.element.addEventListener("mouseleave", () => {
      this.hovered.set(null);
    });
    this.hovered.subscribe((block, previous) => {
      previous?.view.classList.remove(CLASS.hovered);
      hoverScopeOf(previous)?.view.classList.remove(CLASS.hoverScope);
      block?.view.classList.add(CLASS.hovered);
      hoverScopeOf(block)?.view.classList.add(CLASS.hoverScope);
    });
    this.selected.subscribe((block, previous) => {
      previous?.view.classList.remove(CLASS.selected);
      block?.view.classList.add(CLASS.selected);
    });
  }

  /**
   * Returns the block that contains a DOM node of the view.
   *
   * @param target - Usually the target of a mouse event.
   * @returns The innermost block around it, or null if there is none.
   */
  blockAt(target: EventTarget | null): Block<N> | null {
    if (!(target instanceof Element)) return null;
    const view = target.closest(`.${CLASS.element}`);
    return view ? (this.#renderer.blockOfView(view) ?? null) : null;
  }

  /**
   * Shows shortened values with their start, or as their badge alone.
   *
   * @param hide - Whether shortened values show only their badge.
   */
  setHideLongValues(hide: boolean): void {
    this.#renderer.setHideLongValues(hide);
  }

  /**
   * Shows a number of levels: blocks above that level are unfolded, the rest folded.
   *
   * @param level - How many levels are shown. 0 folds everything, `Infinity` unfolds everything.
   */
  showLevels(level: number): void {
    timed(
      log,
      "Showed levels",
      () => {
        for (const block of this.#foldableTopBlocks) block.unfoldLevels(level);
        this.#renderer.renewChunks(this.element);
      },
      { level: Number.isFinite(level) ? level : "all" },
    );
  }

  /**
   * Unfolds one whole level after the other, as long as no more than about `budget` lines
   * become visible. The top level is always unfolded.
   *
   * @param budget - About how many lines may be shown.
   */
  unfoldWithinBudget(budget: number): void {
    let level = this.#foldableTopBlocks;
    let remaining = budget;
    let isTopLevel = true;
    while (level.length > 0) {
      const lines = level.reduce((sum, block) => sum + block.childNodes.length, 0);
      if (!isTopLevel && lines > remaining) break;
      remaining -= lines;
      isTopLevel = false;
      for (const block of level) block.setFolded(false);
      level = level.flatMap((block) => block.foldableChildren);
    }
    this.#renderer.renewChunks(this.element);
  }

  /**
   * Unfolds everything around a node and returns the line that shows it.
   *
   * @remarks
   * Nodes without a line of their own, such as text inside an element drawn on one line,
   * are shown on the first line of the entry they are in.
   *
   * @param node - Any node of the file.
   * @returns The line, or null if the node is not shown.
   */
  reveal(node: N): HTMLElement | null {
    const { syntax } = this;
    const ancestors: N[] = [];
    for (let parent = syntax.parentOf(node); parent; parent = syntax.parentOf(parent)) ancestors.unshift(parent);
    for (const ancestor of ancestors) {
      const block = this.#blockOf(ancestor);
      if (!(block instanceof FoldableBlock)) break;
      block.setFolded(false);
    }
    let current: N | null = node;
    while (current && !this.#renderer.viewOfNode(current)) current = syntax.parentOf(current);
    const view = current && this.#renderer.viewOfNode(current);
    if (!view) return null;
    return this.#renderer.blockOfView(view)?.openingLine ?? view;
  }

  /**
   * Unfolds an entry and everything around it and returns its last line, such as its closing tag.
   *
   * @param node - An entry of the file.
   * @returns The last line, or the entry's only line if it is drawn on one.
   */
  revealClosingLine(node: N): HTMLElement | null {
    const line = this.reveal(node);
    const block = this.#blockOf(node);
    if (!(block instanceof FoldableBlock)) return line;
    block.setFolded(false);
    return block.closingLine ?? line;
  }

  /**
   * Returns the line drawn for a node, without unfolding anything.
   *
   * @param node - Any node of the file.
   * @returns The node's line, the first line of its block, or null if it is not drawn yet.
   */
  drawnLineOf(node: N): HTMLElement | null {
    const view = this.#renderer.viewOfNode(node);
    if (!view) return null;
    return this.#renderer.blockOfView(view)?.openingLine ?? view;
  }

  /**
   * Returns the line a node is shown on, without unfolding anything.
   *
   * @param node - Any node of the file.
   * @param isClosingLine - Whether the node's last line is meant, such as its closing tag.
   * @returns The node's own line, or the first line of the outermost folded entry around it.
   *   Null if the line is not drawn yet.
   */
  shownLineOf(node: N, isClosingLine = false): HTMLElement | null {
    const ancestors: N[] = [];
    for (let parent = this.syntax.parentOf(node); parent; parent = this.syntax.parentOf(parent))
      ancestors.unshift(parent);
    for (const ancestor of ancestors) {
      const block = this.#blockOf(ancestor);
      if (!block) return null;
      if (isFoldable(block) && block.isFolded) return block.openingLine;
    }
    const block = this.#blockOf(node) ?? null;
    if (isClosingLine && isFoldable(block) && !block.isFolded) return block.closingLine ?? block.openingLine;
    return this.drawnLineOf(node);
  }

  /**
   * Selects an entry and goes to it: unfolds the way there, then scrolls its first line
   * into view with a glow.
   *
   * @remarks
   * A node drawn inside another entry's line, such as `<b>` in mixed content, selects the
   * entry whose line it is on.
   *
   * @param node - An entry of the file.
   */
  goTo(node: N): void {
    this.reveal(node);
    let block: Block<N> | undefined;
    for (let current: N | null = node; current && !block; current = this.syntax.parentOf(current)) {
      block = this.#blockOf(current);
    }
    if (!block) return;
    this.selected.set(block);
    this.scrollToBlock(block);
  }

  /**
   * Unfolds the blocks around a block, scrolls its opening line to the middle of the window
   * and lets the line glow.
   *
   * @param block - The block.
   */
  scrollToBlock(block: Block<N>): void {
    for (const ancestor of block.ancestors) ancestor.setFolded(false);
    arriveAt(block.openingLine, "--glow-select");
  }

  /**
   * Returns the folded entries that are shown, with the lines of the formatted file they hide.
   *
   * @remarks
   * Entries inside a folded one are left out. An entry that is unfolded but whose children are
   * not drawn yet counts as showing everything inside it.
   *
   * @returns The folds, in order.
   */
  shownFolds(): Fold[] {
    const { start, lastOpeningLine } = this.lineNumbers;
    const folds: Fold[] = [];
    const visit = (blocks: readonly Block<N>[]): void => {
      for (const block of blocks) {
        if (!isFoldable(block)) continue;
        if (!block.isFolded) {
          visit(block.children);
          continue;
        }
        const first = start.get(block.node);
        const last = lastOpeningLine.get(block.node);
        if (first !== undefined && last !== undefined) {
          folds.push({ start: first, hiddenFrom: last + 1, hiddenTo: this.#lastLineOf(block.node) });
        }
      }
    };
    visit(this.#topBlocks);
    return folds;
  }

  /**
   * Shows where reading a broken file stopped and returns the marker line.
   *
   * @remarks
   * The last branch is unfolded, so the end of what was read is visible. The closing lines
   * along it are marked as unsure, because the parser added them itself and they may be
   * missing from the file.
   *
   * @param error - Where and why reading stopped.
   * @returns The marker line.
   */
  markWhereReadingStopped(error: ParseError): HTMLElement {
    let box = this.element;
    let block: Block<N> | undefined = this.#foldableTopBlocks.at(-1);
    while (block instanceof FoldableBlock) {
      block.setFolded(false);
      block.view.classList.add(CLASS.unsure);
      if (block.closingLine) block.closingLine.title = m.closingMaybeMissing();
      box = block.childBox;
      let lastView = box.lastElementChild;
      if (lastView?.classList.contains(CLASS.chunk)) lastView = lastView.lastElementChild;
      const last = lastView ? this.#renderer.blockOfView(lastView) : undefined;
      if (last && !(last instanceof FoldableBlock)) {
        last.view.classList.add(CLASS.unsure);
        last.view.title = m.closingMaybeMissing();
      }
      block = last;
    }
    const text = error.position
      ? m.readingStoppedAt({ line: error.position.line, column: error.position.column })
      : m.readingStopped();
    return box.appendChild(createElement("div", [CLASS.line, CLASS.readingStopped], text));
  }

  /**
   * The foldable blocks at the top level.
   *
   * @returns The blocks.
   */
  get #foldableTopBlocks(): FoldableBlock<N>[] {
    return this.#topBlocks.filter((block) => block instanceof FoldableBlock);
  }

  /**
   * Returns the last line of an entry in the formatted file.
   *
   * @param node - The entry.
   * @returns Its closing line, or else the last line of what is inside it.
   */
  #lastLineOf(node: N): number {
    const { closingLine, lastOpeningLine } = this.lineNumbers;
    const closing = closingLine.get(node);
    if (closing !== undefined) return closing;
    const shape = this.syntax.shapeOf(node);
    const last = shape.kind === "block" ? shape.children.at(-1) : undefined;
    return last ? this.#lastLineOf(last) : (lastOpeningLine.get(node) ?? 0);
  }

  /**
   * Returns the block drawn for an entry.
   *
   * @param node - The entry.
   * @returns Its block, or undefined if it is not drawn.
   */
  #blockOf(node: N): Block<N> | undefined {
    const view = this.#renderer.viewOfNode(node);
    return view && this.#renderer.blockOfView(view);
  }

  /**
   * Folds or unfolds when an arrow or a `…` badge is clicked, shows the rest of a shortened
   * value when its badge is clicked, and selects an element when one of its tags is clicked.
   * Alt+click folds or unfolds everything inside too.
   *
   * @remarks
   * The `…` badge is only shown on folded elements, so a click on it always unfolds.
   *
   * @param event - The click.
   */
  #onClick(event: MouseEvent): void {
    const { target } = event;
    const more = target instanceof Element ? target.closest(`.${CLASS.more}`) : null;
    if (more) {
      expandLongValue(more);
      return;
    }
    const block = this.blockAt(target);
    if (!block || !(target instanceof Element)) return;
    if (isFoldable(block) && target.closest(`.${CLASS.foldToggle}, .${CLASS.foldedMore}`)) {
      this.#toggle(block, event.altKey);
    } else if (target.closest(`.${CLASS.openingLine}, .${CLASS.closingLine}`)) {
      // A click that ends a text selection should not change the selected element.
      if (window.getSelection()?.isCollapsed !== true) return;
      this.selected.set(this.selected.value === block ? null : block);
    }
  }

  /**
   * Folds or unfolds a block, and lets what it shows fade in.
   *
   * @param block - The block.
   * @param deep - Whether everything inside it is folded or unfolded too.
   */
  #toggle(block: FoldableBlock<N>, deep: boolean): void {
    const unfolding = block.isFolded;
    timed(
      log,
      unfolding ? "Unfolded an entry" : "Folded an entry",
      () => {
        if (unfolding && deep) block.unfoldLevels(Infinity);
        else block.setFolded(!unfolding, deep);
        if (deep) this.#renderer.renewChunks(block.view);
      },
      { deep, children: block.childNodes.length },
    );
    if (unfolding) revealIn(...(block.closingLine ? [block.childBox, block.closingLine] : [block.childBox]));
  }

  /**
   * Moves the selection with the arrow keys, Home and End, and folds with Enter.
   *
   * @remarks
   * Without a selection, the keys start from the entry at the top of the window. Alt with an
   * arrow key is left to the browser, which goes back or forward with it.
   *
   * @param event - The key press.
   */
  #onKeyDown(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey || (event.altKey && event.key !== "Enter")) return;
    const selected = this.selected.value;
    const target = this.#targetOf(event.key, selected ? shownBlockOf(selected) : null, event.altKey);
    if (target === undefined) return;
    event.preventDefault();
    this.element.classList.add(CLASS.keyboard);
    // The status bar shows the hovered entry first, so the pointer would hide where the keys went
    this.hovered.set(null);
    if (!target) return;
    this.selected.set(target);
    target.openingLine.scrollIntoView({ block: "nearest", behavior: "instant" });
  }

  /**
   * Returns the entry a key selects, folding or unfolding on the way.
   *
   * @param key - The key.
   * @param current - The selected entry, or null to start from the entry at the top of the window.
   * @param deep - Whether Enter folds or unfolds everything inside the entry too, as with Alt.
   * @returns The entry, null to select none, or undefined if the key does nothing in the tree.
   */
  #targetOf(key: string, current: Block<N> | null, deep: boolean): Block<N> | null | undefined {
    const top = this.#topBlocks;
    switch (key) {
      case "ArrowDown":
        return current ? nextBlock(current, top) : this.#blockInView();
      case "ArrowUp":
        return current ? previousBlock(current, top) : this.#blockInView();
      case "ArrowRight":
        return this.#stepIn(current);
      case "ArrowLeft":
        return this.#stepOut(current);
      case "Home":
        return top[0] ?? null;
      case "End": {
        const last = top.at(-1);
        return last ? lastShownIn(last) : null;
      }
      case "Enter":
        if (isFoldable(current)) this.#toggle(current, deep);
        return current;
      default:
        return undefined;
    }
  }

  /**
   * Unfolds a folded entry, or else goes to its first child.
   *
   * @param current - The selected entry, or null.
   * @returns The entry to select.
   */
  #stepIn(current: Block<N> | null): Block<N> | null {
    if (isFoldable(current) && current.isFolded) {
      this.#toggle(current, false);
      return current;
    }
    return (current && firstShownChild(current)) ?? current ?? this.#blockInView();
  }

  /**
   * Folds an unfolded entry, or else goes to its parent.
   *
   * @param current - The selected entry, or null.
   * @returns The entry to select.
   */
  #stepOut(current: Block<N> | null): Block<N> | null {
    if (isFoldable(current) && !current.isFolded) {
      this.#toggle(current, false);
      return current;
    }
    return current?.parent ?? current ?? this.#blockInView();
  }

  /**
   * Returns the entry at the top of the window, just below the toolbar and the pinned lines.
   *
   * @returns The entry, or the first one if none is found there.
   */
  #blockInView(): Block<N> | null {
    const covered = parseFloat(this.element.style.getPropertyValue("--covered-top")) || 0;
    return this.blockAt(lineAt(this.element, covered + 1)) ?? this.#topBlocks[0] ?? null;
  }
}

/**
 * Returns the element whose tags and guide light up while a block is hovered.
 *
 * @remarks
 * An element on one line has no guide and no closing line of its own. Its parent's light
 * stays on, so moving the pointer across mixed content does not make it flicker.
 *
 * @param block - The hovered block, or null.
 * @returns The block itself if it can fold, otherwise its parent.
 */
function hoverScopeOf<N extends object>(block: Block<N> | null): FoldableBlock<N> | null {
  if (!block) return null;
  return isFoldable(block) ? block : block.parent;
}
