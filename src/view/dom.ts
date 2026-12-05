import { XHTML_NAMESPACE } from "../xml/nodes"
import { CLASS } from "./classes"

/**
 * Creates an HTML element.
 *
 * @remarks
 * The page is still an XML document, where `document.createElement` would make
 * elements without a namespace that the browser does not render as HTML.
 *
 * @param tag - The tag name, such as `div`.
 * @param className - One class name, or several.
 * @param text - The text content.
 */
export function createElement<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string | readonly string[],
  text?: string,
): HTMLElementTagNameMap[K] {
  const element = document.createElementNS(XHTML_NAMESPACE, tag) as HTMLElementTagNameMap[K]
  if (className) element.classList.add(...(typeof className === "string" ? [className] : className))
  if (text !== undefined) element.textContent = text
  return element
}

/** Appends a `span` with the given text and returns it. */
export function appendSpan(parent: Element, text: string, className?: string | readonly string[]): HTMLSpanElement {
  return parent.appendChild(createElement("span", className, text))
}

/** What a toolbar button shows and does. */
export interface ButtonOptions {
  label: string
  /** Tooltip shown on hover. */
  title?: string
  onClick: (event: MouseEvent) => void
}

/** Appends a button and returns it. */
export function appendButton(parent: Element, { label, title, onClick }: ButtonOptions): HTMLButtonElement {
  const button = parent.appendChild(createElement("button", CLASS.button, label))
  button.type = "button"
  if (title) button.title = title
  button.addEventListener("click", onClick)
  return button
}

/** Marks a toggle button as switched on or off. */
export function setPressed(button: HTMLButtonElement, pressed: boolean): void {
  button.setAttribute("aria-pressed", String(pressed))
}
