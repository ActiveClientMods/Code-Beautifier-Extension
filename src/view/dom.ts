import { XHTML_NAMESPACE } from "../formats/xml/nodes";
import { CLASS } from "./classes";
import { createIcon, type IconName } from "./icons";
import type { Action } from "./actions";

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
  const element = document.createElementNS(XHTML_NAMESPACE, tag) as HTMLElementTagNameMap[K];
  if (className) element.classList.add(...(typeof className === "string" ? [className] : className));
  if (text !== undefined) element.textContent = text;
  return element;
}

/**
 * Calls a function whenever an element changes size.
 *
 * @param element - The element.
 * @param onResize - Called when the element is first laid out and after every change of size.
 * @param signal - Stops following the element, or undefined to follow it as long as it lives.
 */
export function observeResize(element: Element, onResize: () => void, signal?: AbortSignal): void {
  const observer = new ResizeObserver(onResize);
  observer.observe(element);
  signal?.addEventListener(
    "abort",
    () => {
      observer.disconnect();
    },
    { once: true },
  );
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
  return parent.appendChild(createElement("span", className, text));
}

/**
 * Creates a thin vertical line that separates groups of controls.
 *
 * @param className - Further classes, such as the one that hides it in Source view.
 * @returns The divider.
 */
export function createDivider(className?: string): HTMLSpanElement {
  const divider = createElement("span", className ? [CLASS.divider, className] : CLASS.divider);
  divider.setAttribute("aria-hidden", "true");
  return divider;
}

/** What a button shows and does. */
export interface ButtonOptions {
  /** The text on the button. For icon-only buttons, the name screen readers announce. */
  readonly label: string;
  /** Names the button's action in its `data-action` attribute, which the tests use to find it. */
  readonly action: Action;
  /** Tooltip shown on hover. Icon-only buttons show their label when this is missing. */
  readonly title?: string;
  /** An icon shown before the label. */
  readonly icon?: IconName;
  /** Shows the icon alone, as a square button. */
  readonly iconOnly?: boolean;
  /** `outline` gives the button a border, for the main action of a group. */
  readonly variant?: "ghost" | "outline";
  /** Called when the button is clicked. */
  readonly onClick?: (event: MouseEvent) => void;
}

/**
 * Creates a button.
 *
 * @param options - Its label, icon, action, tooltip and click handler.
 * @returns The button.
 */
export function createButton(options: ButtonOptions): HTMLButtonElement {
  const { label, action, title, icon, iconOnly = false, variant = "ghost", onClick } = options;
  const button = createElement("button", CLASS.button);
  button.type = "button";
  button.dataset["action"] = action;
  if (variant === "outline") button.classList.add(CLASS.outlineButton);
  if (iconOnly) {
    button.classList.add(CLASS.iconButton);
    button.setAttribute("aria-label", label);
  }
  const tooltip = title ?? (iconOnly ? label : undefined);
  if (tooltip) button.title = tooltip;
  setButtonContent(button, icon, iconOnly ? undefined : label);
  if (onClick) button.addEventListener("click", onClick);
  return button;
}

/**
 * Replaces what a button shows.
 *
 * @param button - The button.
 * @param icon - The icon, if any.
 * @param label - The visible text, if any.
 */
export function setButtonContent(button: HTMLButtonElement, icon?: IconName, label?: string): void {
  button.replaceChildren();
  if (icon) button.appendChild(createIcon(icon));
  if (label !== undefined) appendSpan(button, label, CLASS.buttonLabel);
}

/**
 * Marks a toggle button as switched on or off.
 *
 * @param button - The button.
 * @param pressed - Whether it is switched on.
 */
export function setPressed(button: HTMLButtonElement, pressed: boolean): void {
  button.setAttribute("aria-pressed", String(pressed));
}
