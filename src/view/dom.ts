import { XHTML_NAMESPACE } from "../xml/nodes"
import { CLASS } from "./classes"

/**
 * Creates an HTML element.
 *
 * @remarks
 * The page is still an XML document, where `document.createElement` would make elements
 * without a namespace that the browser does not render as HTML.
 *
 * @param tag - The tag name, such as `div`.
 * @param className - One class name, or several.
 * @param text - The text content.
 * @returns The element.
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

/**
 * Appends a `span` with the given text.
 *
 * @param parent - The element to append to.
 * @param text - The text of the span.
 * @param className - One class name, or several.
 * @returns The span.
 */
export function appendSpan(parent: Element, text: string, className?: string | readonly string[]): HTMLSpanElement {
  return parent.appendChild(createElement("span", className, text))
}

/** What a button shows and does. */
export interface ButtonOptions {
  /** The text on the button. */
  readonly label: string
  /** Names the button's action in its `data-action` attribute, which the tests use to find it. */
  readonly action: string
  /** Tooltip shown on hover. */
  readonly title?: string
  /** Called when the button is clicked. */
  readonly onClick?: (event: MouseEvent) => void
}

/**
 * Creates a button.
 *
 * @param options - Its label, action, tooltip and click handler.
 * @returns The button.
 */
export function createButton({ label, action, title, onClick }: ButtonOptions): HTMLButtonElement {
  const button = createElement("button", CLASS.button, label)
  button.type = "button"
  button.dataset["action"] = action
  if (title) button.title = title
  if (onClick) button.addEventListener("click", onClick)
  return button
}

/**
 * Marks a toggle button as switched on or off.
 *
 * @param button - The button.
 * @param pressed - Whether it is switched on.
 */
export function setPressed(button: HTMLButtonElement, pressed: boolean): void {
  button.setAttribute("aria-pressed", String(pressed))
}
