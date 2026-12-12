import { type Block, isFoldable } from "./block";

/**
 * Returns the child blocks a block shows, drawing them first if they wait to be drawn.
 *
 * @param block - The block.
 * @returns Its children, or none if it is folded or cannot fold.
 */
function shownChildren<N extends object>(block: Block<N>): readonly Block<N>[] {
  if (!isFoldable(block) || block.isFolded) return [];
  block.drawPending();
  return block.children;
}

/**
 * Returns the blocks a block sits among.
 *
 * @param block - The block.
 * @param topBlocks - The blocks at the top level.
 * @returns Its parent's children, or the top-level blocks.
 */
function siblingsOf<N extends object>(block: Block<N>, topBlocks: readonly Block<N>[]): readonly Block<N>[] {
  return block.parent ? block.parent.children : topBlocks;
}

/**
 * Returns the block that shows a block: the block itself, or the outermost folded block it is
 * hidden in.
 *
 * @param block - The block.
 * @returns The block on screen.
 */
export function shownBlockOf<N extends object>(block: Block<N>): Block<N> {
  return block.ancestors.find((ancestor) => ancestor.isFolded) ?? block;
}

/**
 * Returns the block below a block, as the arrow down key goes.
 *
 * @param block - A block that is shown.
 * @param topBlocks - The blocks at the top level.
 * @returns The next block shown, or null after the last one.
 */
export function nextBlock<N extends object>(block: Block<N>, topBlocks: readonly Block<N>[]): Block<N> | null {
  const first = shownChildren(block)[0];
  if (first) return first;
  for (let current: Block<N> | null = block; current; current = current.parent) {
    const siblings = siblingsOf(current, topBlocks);
    const next = siblings[siblings.indexOf(current) + 1];
    if (next) return next;
  }
  return null;
}

/**
 * Returns the block above a block, as the arrow up key goes.
 *
 * @param block - A block that is shown.
 * @param topBlocks - The blocks at the top level.
 * @returns The previous block shown, or null before the first one.
 */
export function previousBlock<N extends object>(block: Block<N>, topBlocks: readonly Block<N>[]): Block<N> | null {
  const siblings = siblingsOf(block, topBlocks);
  const before = siblings[siblings.indexOf(block) - 1];
  return before ? lastShownIn(before) : block.parent;
}

/**
 * Returns the last block shown inside a block, or the block itself if it shows no children.
 *
 * @param block - The block.
 * @returns The block on the lowest line of the block.
 */
export function lastShownIn<N extends object>(block: Block<N>): Block<N> {
  let last = block;
  for (let children = shownChildren(last); children.length > 0; children = shownChildren(last)) {
    last = children[children.length - 1] ?? last;
  }
  return last;
}

/**
 * Returns the first child a block shows, as the arrow right key goes into an unfolded block.
 *
 * @param block - The block.
 * @returns The first child, or null if it shows none.
 */
export function firstShownChild<N extends object>(block: Block<N>): Block<N> | null {
  return shownChildren(block)[0] ?? null;
}
