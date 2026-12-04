import { COPY_INDENT } from "./settings"
import {
  doctypeText,
  escapeAttr,
  escapeExact,
  escapeText,
  isCData,
  isComment,
  isDoctype,
  isElement,
  isPI,
  isText,
  layout,
  piText,
  reindent,
  textLines,
  wrapsAttributes,
} from "./xml"

/** The whole document as formatted text, the way the beautified view shows it. */
export function formatDocument(nodes: readonly Node[], decl: string): string {
  const lines = nodes.flatMap((node) => formatNode(node))
  return (decl ? [decl, ...lines] : lines).join("\n") + "\n"
}

export function formatNode(node: Node, depth = 0): string[] {
  const pad = COPY_INDENT.repeat(depth)
  if (isElement(node)) return formatElement(node, depth)
  if (isCData(node)) return [`${pad}<![CDATA[${node.data}]]>`]
  if (isText(node)) return textLines(node.data).map((line) => pad + escapeText(line))
  if (isComment(node)) return [pad + "<!--" + reindent(node.data).join("\n" + pad) + "-->"]
  if (isPI(node)) return [pad + piText(node)]
  if (isDoctype(node)) return [pad + doctypeText(node)]
  return []
}

function formatElement(el: Element, depth: number): string[] {
  const pad = COPY_INDENT.repeat(depth)
  const name = el.nodeName
  const attrs = Array.from(el.attributes, (a) => `${a.name}="${escapeAttr(a.value)}"`)
  const open = wrapsAttributes(el)
    ? `<${name}\n` + attrs.map((a) => pad + COPY_INDENT + a).join("\n")
    : `<${name}` + attrs.map((a) => ` ${a}`).join("")

  const lay = layout(el)
  switch (lay.kind) {
    case "empty":
      return [`${pad}${open}/>`]
    case "raw":
      return [`${pad}${open}>${Array.from(el.childNodes, exactText).join("")}</${name}>`]
    case "inline": {
      const escape = lay.exact ? escapeExact : escapeText
      const inner = lay.cdata ? `<![CDATA[${lay.text}]]>` : escape(lay.text)
      return [`${pad}${open}>${inner}</${name}>`]
    }
    case "block":
      return [`${pad}${open}>`, ...lay.children.flatMap((child) => formatNode(child, depth + 1)), `${pad}</${name}>`]
  }
}

/** Whitespace-preserving content, exactly as it is, with no indentation added. */
function exactText(node: Node): string {
  if (isElement(node)) {
    const attrs = Array.from(node.attributes, (a) => ` ${a.name}="${escapeAttr(a.value)}"`).join("")
    const inner = Array.from(node.childNodes, exactText).join("")
    return node.firstChild ? `<${node.nodeName}${attrs}>${inner}</${node.nodeName}>` : `<${node.nodeName}${attrs}/>`
  }
  if (isCData(node)) return `<![CDATA[${node.data}]]>`
  if (isText(node)) return escapeExact(node.data)
  if (isComment(node)) return `<!--${node.data}-->`
  if (isPI(node)) return piText(node)
  return ""
}
