import { XHTML_NS } from "./xml"

/** Creates an HTML element. The page is an XML document, so HTML elements need their namespace. */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string | null,
  text?: string | null,
): HTMLElementTagNameMap[K] {
  const el = document.createElementNS(XHTML_NS, tag) as HTMLElementTagNameMap[K]
  if (className) el.className = className
  if (text != null) el.textContent = text
  return el
}

export const span = (parent: Element, className: string | null, text: string) =>
  parent.appendChild(h("span", className, text))

export function button(parent: Element, label: string, title: string | null, onClick: () => void): HTMLButtonElement {
  const b = parent.appendChild(h("button", "xb-btn", label))
  b.type = "button"
  if (title) b.title = title
  b.addEventListener("click", onClick)
  return b
}

/** Copies text and briefly confirms it on the button that was clicked. */
export async function copyText(text: string, feedback: HTMLButtonElement): Promise<void> {
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    const area = document.body.appendChild(h("textarea"))
    area.value = text
    area.select()
    document.execCommand("copy")
    area.remove()
  }
  const label = feedback.textContent
  feedback.textContent = "Copied ✓"
  setTimeout(() => (feedback.textContent = label), 1200)
}
