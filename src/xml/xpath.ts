import { ancestorsOf } from "./nodes"

/**
 * Returns one XPath step for an element: its name, followed by its position when
 * it has siblings of the same name, for example `item[2]`.
 *
 * @param element - The element.
 * @returns The step.
 */
export function xpathStep(element: Element): string {
  const siblings = element.parentElement ? Array.from(element.parentElement.children) : [element]
  const sameName = siblings.filter((sibling) => sibling.nodeName === element.nodeName)
  if (sameName.length < 2) return element.nodeName
  return `${element.nodeName}[${sameName.indexOf(element) + 1}]`
}

/**
 * Returns the absolute XPath of an element, for example `/orders/order[2]/items`.
 *
 * @param element - The element to describe.
 * @param topLevel - The top-level nodes of the document, where the path starts.
 * @returns The XPath, with names as written in the file.
 */
export function xpathOf(element: Element, topLevel: ReadonlySet<Node>): string {
  return "/" + [...ancestorsOf(element, topLevel), element].map(xpathStep).join("/")
}
