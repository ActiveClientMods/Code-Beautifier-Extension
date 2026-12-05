import { CLASS } from "../classes"

/** Draws the children of a {@link FoldableBlock} the first time it is unfolded. */
export interface ChildRenderer {
  /**
   * Draws the shown children of a block into its child box.
   *
   * @param block - The block.
   * @returns The blocks of the child elements.
   */
  drawChildren(block: FoldableBlock): Block[]
}

/** The DOM of a block and where it sits in the tree. */
export interface BlockParts {
  /** The XML element shown. */
  readonly element: Element
  /** The block of the parent element, or null at the top level. */
  readonly parent: FoldableBlock | null
  /** The `div` that holds the whole block. */
  readonly view: HTMLElement
  /** The line with the opening tag. For elements drawn on one line, the only line. */
  readonly openingLine: HTMLElement
}

/** The view of one XML element in the tree. */
export abstract class Block {
  readonly element: Element
  readonly parent: FoldableBlock | null
  readonly view: HTMLElement
  readonly openingLine: HTMLElement
  /** How many elements this one is nested in. Top-level elements have depth 0. */
  readonly depth: number

  /**
   * Creates the block of an element whose DOM is already built.
   *
   * @param parts - The element, its parent block and its DOM.
   */
  constructor({ element, parent, view, openingLine }: BlockParts) {
    this.element = element
    this.parent = parent
    this.view = view
    this.openingLine = openingLine
    this.depth = parent ? parent.depth + 1 : 0
  }

  /**
   * The blocks this one is nested in, outermost first.
   *
   * @returns The ancestors.
   */
  get ancestors(): FoldableBlock[] {
    const ancestors: FoldableBlock[] = []
    for (let current = this.parent; current; current = current.parent) ancestors.unshift(current)
    return ancestors
  }

  /**
   * The blocks from the top level down to this one, which is the last.
   *
   * @returns The path.
   */
  get path(): Block[] {
    return [...this.ancestors, this]
  }
}

/** An element drawn on one line, such as `<a>text</a>` or `<a/>`. It cannot be folded. */
export class LeafBlock extends Block {}

/** The DOM parts that only foldable blocks have. */
export interface FoldableParts extends BlockParts {
  /** Holds the views of the children, indented and with an indent guide. */
  readonly childBox: HTMLElement
  /** The line with the closing tag. */
  readonly closingLine: HTMLElement
  /** The children that are shown, without whitespace-only text. */
  readonly childNodes: readonly Node[]
  /** Draws the children when the block is unfolded for the first time. */
  readonly renderer: ChildRenderer
}

/**
 * An element whose children go on lines of their own, so it can be folded.
 *
 * @remarks
 * Blocks start folded, and their children are only drawn the first time they are unfolded.
 * This keeps files with tens of thousands of elements fast.
 */
export class FoldableBlock extends Block {
  readonly childBox: HTMLElement
  readonly closingLine: HTMLElement
  readonly childNodes: readonly Node[]
  readonly #renderer: ChildRenderer
  /** The blocks of the child elements, or null while the children are not drawn. */
  #children: Block[] | null = null

  /**
   * Creates the block of a foldable element whose DOM is already built.
   *
   * @param parts - The element, its parent block, its DOM and the renderer for its children.
   */
  constructor(parts: FoldableParts) {
    super(parts)
    this.childBox = parts.childBox
    this.closingLine = parts.closingLine
    this.childNodes = parts.childNodes
    this.#renderer = parts.renderer
  }

  /**
   * Whether the children are hidden.
   *
   * @returns Whether the block is folded.
   */
  get isFolded(): boolean {
    return this.view.classList.contains(CLASS.folded)
  }

  /**
   * The foldable blocks among the children. Empty while the children are not drawn.
   *
   * @returns The foldable child blocks.
   */
  get foldableChildren(): FoldableBlock[] {
    return (this.#children ?? []).filter((child) => child instanceof FoldableBlock)
  }

  /**
   * Folds or unfolds the block.
   *
   * @param folded - Whether it is folded afterwards.
   * @param deep - Whether every block inside it changes too.
   */
  setFolded(folded: boolean, deep = false): void {
    if (!folded) this.#children ??= this.#renderer.drawChildren(this)
    this.view.classList.toggle(CLASS.folded, folded)
    if (deep) for (const child of this.foldableChildren) child.setFolded(folded, true)
  }
}
