import { button, copyText, h } from "./dom"
import { formatDocument } from "./format"
import { createSearch } from "./search"
import { START_LINES } from "./settings"
import type { ParseError, Source } from "./source"
import { createStatusBar } from "./status"
import { childBox, foldable, openLevels, renderNode, setFolded, setLevel } from "./tree"
import { isElement } from "./xml"

/** Replaces the (already emptied) page with the beautified view of `src`. */
export function createViewer(src: Source): void {
  const fileName = decodeURIComponent(location.pathname.split("/").pop() ?? "")

  const html = h("html", "xb-root")
  html.appendChild(h("head")).appendChild(h("title", null, fileName))
  const body = html.appendChild(h("body"))
  document.appendChild(html)

  const bar = body.appendChild(h("div", "xb-bar"))
  const errorBanner = src.error ? body.appendChild(createErrorBanner(src)) : null
  const doc = body.appendChild(h("div", "xb-doc"))
  if (src.decl) doc.appendChild(h("div", "xb-line xb-pi", src.decl))
  for (const node of src.nodes) {
    const view = renderNode(node, 0)
    if (view) doc.appendChild(view)
  }
  openLevels(doc, START_LINES)
  const stopMarker = src.error ? markWhereReadingStopped(doc, src.error) : null
  const status = createStatusBar(body, doc)

  // Source view, built the first time it is opened
  let sourceMode = false
  let sourcePre: HTMLPreElement | null = null
  const sourceText = () =>
    src.raw ??
    (src.decl ? src.decl + "\n" : "") + src.nodes.map((n) => new XMLSerializer().serializeToString(n)).join("\n")

  function showSource(on: boolean) {
    sourceMode = on
    if (on && !sourcePre) {
      sourcePre = body.insertBefore(h("pre", "xb-source", sourceText()), status)
      if (src.raw == null) {
        sourcePre.title = "Rebuilt from what Edge parsed: quoting and entities may differ slightly from the file"
      }
    }
    doc.classList.toggle("xb-hidden", on)
    sourcePre?.classList.toggle("xb-hidden", !on)
    bar.classList.toggle("xb-in-source", on)
    prettyButton.setAttribute("aria-pressed", String(!on))
    sourceButton.setAttribute("aria-pressed", String(on))
  }

  // Toolbar
  const stats = countElements(src.nodes)
  bar.appendChild(h("span", "xb-file", fileName))
  bar.appendChild(h("span", "xb-stats", `${plural(stats.count, "element")} · depth ${stats.depth}`))
  createSearch({ bar, doc, nodes: src.nodes, isActive: () => !sourceMode })

  const viewGroup = bar.appendChild(h("span", "xb-seg"))
  const prettyButton = button(viewGroup, "Beautified", "Highlighted, indented view", () => showSource(false))
  const sourceButton = button(viewGroup, "Source", "The XML as Edge read it, unformatted", () => showSource(true))

  const foldGroup = bar.appendChild(h("span", "xb-seg xb-pretty-only"))
  button(foldGroup, "Expand all", null, () => setLevel(doc, Infinity))
  button(foldGroup, "Collapse all", null, () => setLevel(doc, 0))
  const levelGroup = bar.appendChild(h("span", "xb-seg xb-pretty-only"))
  levelGroup.appendChild(h("span", "xb-label", "Levels"))
  for (const n of [1, 2, 3, 4, 5]) button(levelGroup, String(n), `Show ${plural(n, "level")}`, () => setLevel(doc, n))

  const wrapButton = button(bar, "Wrap", "Wrap long lines", () => {
    const noWrap = body.classList.toggle("xb-nowrap")
    wrapButton.setAttribute("aria-pressed", String(!noWrap))
  })
  wrapButton.setAttribute("aria-pressed", "true")

  const copyButton = button(bar, "Copy", "Copy the whole file (formatted, or as-is in Source view)", () => {
    void copyText(sourceMode ? sourceText() : formatDocument(src.nodes, src.decl), copyButton)
  })

  if (errorBanner && stopMarker) {
    button(errorBanner, "Jump to where reading stopped", null, () => {
      showSource(false)
      stopMarker.scrollIntoView({ block: "center" })
    })
  }
  showSource(false)
}

const plural = (n: number, word: string) => `${n.toLocaleString()} ${word}${n === 1 ? "" : "s"}`

function countElements(nodes: Iterable<Node>, depth = 0, acc = { count: 0, depth: 0 }) {
  for (const node of nodes) {
    if (!isElement(node)) continue
    acc.count++
    acc.depth = Math.max(acc.depth, depth + 1)
    countElements(node.children, depth + 1, acc)
  }
  return acc
}

function createErrorBanner({ error, raw, nodes }: Source): HTMLElement {
  const banner = h("div", "xb-error")
  if (!error) return banner
  const where = error.line ? `Line ${error.line}, column ${error.col}: ` : ""
  banner.appendChild(h("strong", null, "This file is not well-formed XML. "))
  banner.appendChild(h("span", null, where + error.text))

  const brokenLine = error.line && raw ? raw.split(/\r\n?|\n/)[error.line - 1] : undefined
  if (error.line && brokenLine != null) {
    const number = String(error.line)
    const caret = " ".repeat(Math.max(0, (error.col ?? 1) - 1)) + "^"
    banner.appendChild(h("pre", null, `${number} | ${brokenLine}\n${" ".repeat(number.length)} | ${caret}`))
  }
  const note = nodes.length
    ? "Edge stops reading at the first error, so only the part before it is shown below."
    : "Nothing before the error could be read."
  banner.appendChild(h("div", "xb-note", note))
  return banner
}

/**
 * Unfolds the last branch, so the end of what Edge read is visible, and marks its
 * closing tags as unsure: Edge stopped reading inside this branch, so they may
 * not exist in the file.
 */
function markWhereReadingStopped(doc: HTMLElement, error: ParseError): HTMLElement {
  const unsure = "Edge stopped reading near here, so this closing tag may be missing from the file"
  let block = foldable(doc).pop()
  let box = doc
  while (block) {
    setFolded(block, false)
    block.classList.add("xb-unsure")
    if (block.lastElementChild instanceof HTMLElement) block.lastElementChild.title = unsure
    box = childBox(block)
    const last = box.lastElementChild
    if (last instanceof HTMLElement && last.matches(".xb-leaf")) {
      last.classList.add("xb-unsure")
      last.title = unsure
    }
    block = last instanceof HTMLElement && last.matches(".xb-el:not(.xb-leaf)") ? last : undefined
  }
  const where = error.line ? `. The error is at line ${error.line}, column ${error.col}.` : ""
  return box.appendChild(h("div", "xb-line xb-stop", `⚠ Last content Edge could read is above${where}`))
}
