/**
 * CSS class names of the view, as used by the stylesheets in `src/styles/`.
 *
 * @remarks
 * Every class starts with `xb-`, so the names cannot clash with anything on the page.
 */
export const CLASS = {
  root: "xb-root",
  hidden: "xb-hidden",
  noWrap: "xb-no-wrap",
  icon: "xb-icon",

  button: "xb-button",
  iconButton: "xb-icon-button",
  outlineButton: "xb-outline-button",
  buttonLabel: "xb-button-label",
  buttonGroup: "xb-button-group",
  segmented: "xb-segmented",
  divider: "xb-divider",

  toolbar: "xb-toolbar",
  toolbarTitle: "xb-toolbar-title",
  toolbarControls: "xb-toolbar-controls",
  toolbarInSource: "xb-in-source",
  formattedOnly: "xb-formatted-only",
  fileName: "xb-file-name",
  stats: "xb-stats",

  search: "xb-search",
  searchInput: "xb-search-input",
  searchCounter: "xb-search-counter",
  searchNoMatch: "xb-search-no-match",
  searchSwitch: "xb-search-switch",
  currentMatch: "xb-current-match",

  errorBanner: "xb-error-banner",
  errorTitle: "xb-error-title",
  errorMessage: "xb-error-message",
  errorExcerpt: "xb-error-excerpt",
  errorNote: "xb-error-note",
  unsure: "xb-unsure",
  readingStopped: "xb-reading-stopped",

  tree: "xb-tree",
  source: "xb-source",
  line: "xb-line",
  element: "xb-element",
  leaf: "xb-leaf",
  verbatim: "xb-verbatim",
  folded: "xb-folded",
  foldToggle: "xb-fold-toggle",
  foldedMore: "xb-folded-more",
  foldedClosingTag: "xb-folded-closing-tag",
  more: "xb-more",
  moreHasHit: "xb-more-has-hit",
  attachment: "xb-attachment",
  openingLine: "xb-opening-line",
  closingLine: "xb-closing-line",
  children: "xb-children",
  chunk: "xb-chunk",
  placeholder: "xb-placeholder",
  hovered: "xb-hovered",
  hoverScope: "xb-hover-scope",
  selected: "xb-selected",
  keyboard: "xb-keyboard",
  arriving: "xb-arriving",

  punctuation: "xb-punctuation",
  tagName: "xb-tag-name",
  prefix: "xb-prefix",
  closingTag: "xb-closing-tag",
  attribute: "xb-attribute",
  deeperLine: "xb-deeper-line",
  subLine: "xb-sub-line",
  namespaceDeclaration: "xb-namespace-declaration",
  value: "xb-value",
  text: "xb-text",
  key: "xb-key",
  number: "xb-number",
  keyword: "xb-keyword",
  anchor: "xb-anchor",
  typeTag: "xb-type-tag",
  entity: "xb-entity",
  cdata: "xb-cdata",
  comment: "xb-comment",
  processingInstruction: "xb-processing-instruction",

  statusBar: "xb-status-bar",
  crumbs: "xb-crumbs",
  crumb: "xb-crumb",
  crumbId: "xb-crumb-id",
  crumbSeparator: "xb-crumb-separator",
  hint: "xb-hint",

  stickyHeaders: "xb-sticky-headers",
  stickyLine: "xb-sticky-line",
  stickyTag: "xb-sticky-tag",
} as const satisfies Record<string, `xb-${string}`>

/** Names of the CSS highlights that mark search hits, styled with `::highlight()` in the stylesheets. */
export const HIGHLIGHT = {
  hit: "xb-hit",
  currentHit: "xb-current-hit",
} as const satisfies Record<string, `xb-${string}`>
