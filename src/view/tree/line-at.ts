import { CLASS } from "../classes";

/**
 * Returns the line of the tree at a height of the window.
 *
 * @remarks
 * Walks down from the tree to the line, looking among the children at each level with a
 * binary search, so it only reads the boxes on the way. Hit testing with
 * `document.elementsFromPoint` visits every box drawn, which takes tens of milliseconds in
 * files with tens of thousands of lines.
 *
 * @param tree - The element of the tree.
 * @param y - The height, in pixels from the top of the window.
 * @returns The line, or null if there is none at that height.
 */
export function lineAt(tree: Element, y: number): Element | null {
  let found = childAt(tree, y);
  while (found && !found.classList.contains(CLASS.line)) found = childAt(found, y);
  return found;
}

/**
 * Returns the child of an element at a height of the window.
 *
 * @param parent - The element, whose children are drawn one below the other.
 * @param y - The height, in pixels from the top of the window.
 * @returns The child, or null if none is at that height.
 */
function childAt(parent: Element, y: number): Element | null {
  const isAt = (box: DOMRect): boolean => box.top <= y && y < box.bottom;
  let low = 0;
  let high = parent.children.length - 1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    const child = parent.children.item(middle);
    if (!child) return null;
    const box = child.getBoundingClientRect();
    // A hidden child, such as the children of a folded block, has no box to compare with
    if (box.height === 0) return [...parent.children].find((other) => isAt(other.getBoundingClientRect())) ?? null;
    if (y < box.top) high = middle - 1;
    else if (y >= box.bottom) low = middle + 1;
    else return child;
  }
  return null;
}
