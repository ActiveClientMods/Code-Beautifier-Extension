/**
 * CSS class names of the view, as used by viewer.css.
 *
 * @remarks
 * Every class starts with `xb-`, so the names cannot clash with anything on the page.
 */
export const CLASS = {
  root: "xb-root",
  hidden: "xb-hidden",
  noWrap: "xb-nowrap",

  toolbar: "xb-bar",
  toolbarInSource: "xb-in-source",
  beautifiedOnly: "xb-pretty-only",
  button: "xb-btn",
  buttonGroup: "xb-seg",
  label: "xb-label",
  fileName: "xb-file",
  stats: "xb-stats",

  search: "xb-search",
  searchInput: "xb-search-input",
  searchCounter: "xb-count",
  searchNoMatch: "xb-no-match",
  currentMatch: "xb-current",

  errorBanner: "xb-error",
  errorNote: "xb-note",
  unsure: "xb-unsure",
  readingStopped: "xb-stop",

  tree: "xb-doc",
  source: "xb-source",
  line: "xb-line",
  element: "xb-el",
  leaf: "xb-leaf",
  verbatim: "xb-exact",
  folded: "xb-folded",
  foldToggle: "xb-fold",
  foldedMore: "xb-more",
  foldedClosingTag: "xb-inclose",
  openingLine: "xb-open",
  closingLine: "xb-close",
  children: "xb-kids",
  hovered: "xb-hl",
  selected: "xb-sel",

  punctuation: "xb-p",
  tagName: "xb-tag",
  prefix: "xb-prefix",
  closingTag: "xb-endtag",
  attribute: "xb-attr",
  attributeLine: "xb-attrline",
  namespaceDeclaration: "xb-ns",
  value: "xb-val",
  text: "xb-txt",
  textLine: "xb-text",
  entity: "xb-ent",
  cdata: "xb-cdata",
  comment: "xb-comment",
  processingInstruction: "xb-pi",

  statusBar: "xb-status",
  crumbs: "xb-crumbs",
  crumb: "xb-crumb",
  crumbId: "xb-crumb-id",
  crumbSeparator: "xb-sep",
  hint: "xb-hint",
} as const satisfies Record<string, `xb-${string}`>

/** Names of the CSS highlights that mark search hits, styled with `::highlight()` in viewer.css. */
export const HIGHLIGHT = {
  hit: "xb-hit",
  currentHit: "xb-hit-current",
} as const satisfies Record<string, `xb-${string}`>

/** Number of indent guide colours. Children at depth `d` get the class `xb-g` followed by `d` modulo this. */
export const GUIDE_COLOURS = 6

/**
 * Returns the class of the indent guide for children at the given depth.
 *
 * @param depth - The depth of the element whose children get the guide.
 * @returns The class name.
 */
export function guideClass(depth: number): `xb-g${number}` {
  return `xb-g${depth % GUIDE_COLOURS}`
}
