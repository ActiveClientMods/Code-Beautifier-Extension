import { button, copyText, h } from "./dom"
import { formatNode } from "./format"
import { elementOf, setFolded } from "./tree"
import { stepOf } from "./xml"

const HINT =
  "Hover a line to see where it sits · click a tag to select it · Alt+click an arrow to fold everything inside"

const parentBlock = (block: HTMLElement) => block.parentElement?.closest<HTMLElement>(".xb-el") ?? null

function pathOf(block: HTMLElement): HTMLElement[] {
  const path: HTMLElement[] = []
  let current: HTMLElement | null = block
  while (current) {
    path.unshift(current)
    current = parentBlock(current)
  }
  return path
}

export const xpathOf = (block: HTMLElement) =>
  "/" +
  pathOf(block)
    .map((b) => stepOf(elementOf(b)))
    .join("/")

/**
 * The bar at the bottom: path of the hovered or selected element, and the
 * buttons that copy the selected element. Also handles hover and selection.
 */
export function createStatusBar(body: HTMLElement, doc: HTMLElement) {
  const status = body.appendChild(h("div", "xb-status"))
  const crumbs = status.appendChild(h("span", "xb-crumbs"))
  const copyElement = button(status, "Copy element", "Copy the selected element, formatted", () => {
    if (selected) void copyText(formatNode(elementOf(selected)).join("\n") + "\n", copyElement)
  })
  const copyXPath = button(
    status,
    "Copy XPath",
    "Copy the selected element's path, e.g. /orders/order[2]/items",
    () => {
      if (selected) void copyText(xpathOf(selected), copyXPath)
    },
  )

  let hovered: HTMLElement | null = null
  let selected: HTMLElement | null = null

  function showPath(block: HTMLElement | null) {
    crumbs.replaceChildren()
    if (!block) crumbs.appendChild(h("span", "xb-hint", HINT))
    else {
      pathOf(block).forEach((b, i) => {
        if (i) crumbs.appendChild(h("span", "xb-sep", "›"))
        const el = elementOf(b)
        const crumb = crumbs.appendChild(h("span", "xb-crumb", stepOf(el)))
        const id = el.getAttribute("id") ?? el.getAttribute("name")
        if (id) crumb.appendChild(h("span", "xb-crumb-id", ` ${id}`))
        crumb.addEventListener("click", () => {
          select(b)
          reveal(b)
        })
      })
    }
    copyElement.disabled = copyXPath.disabled = !selected
  }

  function setHover(block: HTMLElement | null) {
    if (block === hovered) return
    hovered?.classList.remove("xb-hl")
    hovered = block
    hovered?.classList.add("xb-hl")
    showPath(hovered ?? selected)
  }

  function select(block: HTMLElement | null) {
    selected?.classList.remove("xb-sel")
    selected = block
    selected?.classList.add("xb-sel")
    showPath(hovered ?? selected)
  }

  function reveal(block: HTMLElement) {
    pathOf(block)
      .slice(0, -1)
      .forEach((ancestor) => setFolded(ancestor, false))
    block.scrollIntoView({ block: "center" })
  }

  doc.addEventListener("mouseover", (e) => setHover(blockAt(e.target)))
  doc.addEventListener("mouseleave", () => setHover(null))
  doc.addEventListener("click", (e) => {
    const target = e.target instanceof Element ? e.target : null
    const block = blockAt(target)
    if (!target || !block) return
    if (target.closest(".xb-fold")) setFolded(block, !block.classList.contains("xb-folded"), e.altKey)
    else if (target.closest(".xb-more")) setFolded(block, false, e.altKey)
    else if (target.closest(".xb-open, .xb-close") && window.getSelection()?.isCollapsed) {
      select(selected === block ? null : block)
    }
  })
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") select(null)
  })

  showPath(null)
  return status
}

const blockAt = (target: EventTarget | null) =>
  target instanceof Element ? target.closest<HTMLElement>(".xb-el") : null
