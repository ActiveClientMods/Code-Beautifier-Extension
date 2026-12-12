import { CLASS } from "../classes";

/**
 * Draws the children of a {@link FoldableBlock} the first time it is unfolded.
 *
 * @typeParam N - The type of the nodes.
 */
export interface ChildRenderer<N extends object> {
  /**
   * Draws the shown children of a block into its child box.
   *
   * @param block - The block.
   * @returns The blocks of the child entries.
   */
  drawChildren(block: FoldableBlock<N>): Block<N>[];

  /**
   * Tells whether a block may be on screen soon, so its children should be drawn now.
   *
   * @param block - The block.
   * @returns False if the block is in a part of the page the browser skips for being far off screen.
   */
  isNearScreen(block: FoldableBlock<N>): boolean;

  /**
   * Holds the place of a block's children until they are drawn, with about their height, and
   * draws them once the block comes near the screen or the browser has time.
   *
   * @param block - The block, unfolded but with its children not drawn.
   * @param levels - How many levels are unfolded, counting the block's own.
   */
  drawLater(block: FoldableBlock<N>, levels: number): void;
}

/**
 * The DOM of a block and where it sits in the tree.
 *
 * @typeParam N - The type of the nodes.
 */
export interface BlockParts<N extends object> {
  /** The entry shown, such as an XML element. */
  readonly node: N;
  /** The block of the parent entry, or null at the top level. */
  readonly parent: FoldableBlock<N> | null;
  /** The `div` that holds the whole block. */
  readonly view: HTMLElement;
  /** The first line, such as the opening tag. For entries drawn on one line, the only line. */
  readonly openingLine: HTMLElement;
}

/**
 * The view of one entry in the tree, such as an XML element.
 *
 * @typeParam N - The type of the nodes.
 */
export abstract class Block<N extends object = object> {
  readonly node: N;
  readonly parent: FoldableBlock<N> | null;
  readonly view: HTMLElement;
  readonly openingLine: HTMLElement;
  /** How many entries this one is nested in. Top-level entries have depth 0. */
  readonly depth: number;

  /**
   * Creates the block of an entry whose DOM is already built.
   *
   * @param parts - The entry, its parent block and its DOM.
   */
  constructor({ node, parent, view, openingLine }: BlockParts<N>) {
    this.node = node;
    this.parent = parent;
    this.view = view;
    this.openingLine = openingLine;
    this.depth = parent ? parent.depth + 1 : 0;
  }

  /**
   * The blocks this one is nested in, outermost first.
   *
   * @returns The ancestors.
   */
  get ancestors(): FoldableBlock<N>[] {
    const ancestors: FoldableBlock<N>[] = [];
    for (let current = this.parent; current; current = current.parent) ancestors.unshift(current);
    return ancestors;
  }

  /**
   * The blocks from the top level down to this one, which is the last.
   *
   * @returns The path.
   */
  get path(): Block<N>[] {
    return [...this.ancestors, this];
  }
}

/**
 * An entry drawn on one line, such as `<a>text</a>` or `key: value`. It cannot be folded.
 *
 * @typeParam N - The type of the nodes.
 */
export class LeafBlock<N extends object = object> extends Block<N> {}

/**
 * The DOM parts that only foldable blocks have.
 *
 * @typeParam N - The type of the nodes.
 */
export interface FoldableParts<N extends object> extends BlockParts<N> {
  /** Holds the views of the children, indented and with an indent guide. */
  readonly childBox: HTMLElement;
  /** The last line, such as the closing tag, or null in languages whose blocks have none. */
  readonly closingLine: HTMLElement | null;
  /** The children that are shown. */
  readonly childNodes: readonly N[];
  /** Draws the children when the block is unfolded for the first time. */
  readonly renderer: ChildRenderer<N>;
}

/**
 * An entry whose children go on lines of their own, so it can be folded.
 *
 * @remarks
 * Blocks start folded, and their children are only drawn the first time they are unfolded.
 * This keeps files with tens of thousands of entries fast.
 *
 * @typeParam N - The type of the nodes.
 */
export class FoldableBlock<N extends object = object> extends Block<N> {
  readonly childBox: HTMLElement;
  readonly closingLine: HTMLElement | null;
  readonly childNodes: readonly N[];
  readonly #renderer: ChildRenderer<N>;
  /** The blocks of the child entries, or null while the children are not drawn. */
  #children: Block<N>[] | null = null;
  /** How many levels to unfold once the children are drawn, or null if none wait for that. */
  #pendingLevels: number | null = null;

  /**
   * Creates the block of a foldable entry whose DOM is already built.
   *
   * @param parts - The entry, its parent block, its DOM and the renderer for its children.
   */
  constructor(parts: FoldableParts<N>) {
    super(parts);
    this.childBox = parts.childBox;
    this.closingLine = parts.closingLine;
    this.childNodes = parts.childNodes;
    this.#renderer = parts.renderer;
  }

  /**
   * Whether the children are hidden.
   *
   * @returns Whether the block is folded.
   */
  get isFolded(): boolean {
    return this.view.classList.contains(CLASS.folded);
  }

  /**
   * The blocks of the child entries, in order. Empty while the children are not drawn.
   *
   * @returns The child blocks.
   */
  get children(): readonly Block<N>[] {
    return this.#children ?? [];
  }

  /**
   * The foldable blocks among the children. Empty while the children are not drawn.
   *
   * @returns The foldable child blocks.
   */
  get foldableChildren(): FoldableBlock<N>[] {
    return (this.#children ?? []).filter((child) => child instanceof FoldableBlock);
  }

  /**
   * Folds or unfolds the block.
   *
   * @param folded - Whether it is folded afterwards.
   * @param deep - Whether every block inside it changes too.
   */
  setFolded(folded: boolean, deep = false): void {
    if (folded && deep) this.#pendingLevels = null;
    if (!folded) this.#draw();
    this.view.classList.toggle(CLASS.folded, folded);
    if (deep) for (const child of this.foldableChildren) child.setFolded(folded, true);
  }

  /**
   * Unfolds the block and the levels inside it, and folds everything deeper.
   *
   * @remarks
   * The children of a block far off screen are not drawn yet. They are drawn when the block
   * comes near the screen or the browser has time, so unfolding a large file answers at once.
   *
   * @param levels - How many levels are unfolded, counting the block's own. 0 folds it with
   *   everything inside, `Infinity` unfolds everything.
   */
  unfoldLevels(levels: number): void {
    if (levels <= 0) {
      this.setFolded(true, true);
      return;
    }
    if (!this.#children && !this.#renderer.isNearScreen(this)) {
      this.#pendingLevels = levels;
      this.view.classList.remove(CLASS.folded);
      this.#renderer.drawLater(this, levels);
      return;
    }
    this.setFolded(false);
    for (const child of this.foldableChildren) child.unfoldLevels(levels - 1);
  }

  /** Draws the children that wait to be drawn, unless the block is folded. */
  drawPending(): void {
    if (this.#pendingLevels !== null && !this.isFolded) this.#draw();
  }

  /** Draws the children if they are not drawn yet, and unfolds the levels that waited for them. */
  #draw(): void {
    if (this.#children) return;
    this.childBox.replaceChildren();
    this.#children = this.#renderer.drawChildren(this);
    const levels = this.#pendingLevels;
    this.#pendingLevels = null;
    if (levels !== null) for (const child of this.foldableChildren) child.unfoldLevels(levels - 1);
  }
}

/**
 * Tells whether a block can fold, keeping the type of its nodes.
 *
 * @param block - The block, or null.
 * @returns Whether it is a {@link FoldableBlock}.
 */
export function isFoldable<N extends object>(block: Block<N> | null): block is FoldableBlock<N> {
  return block instanceof FoldableBlock;
}
