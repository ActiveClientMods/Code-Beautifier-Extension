---
version: 1
slug: "src-workspace-workspace-html"
primary_target: "src/workspace/workspace.html"
related_targets: ["src/view/viewer.ts","src/options/options.ts","src/styles/tokens.css"]
---

# Surface brief: the extension's pages

## Scope

Every page the extension draws, as one surface in one world: the view of a local file (toolbar, tree and source, status bar, banners), the page of tabs (tab strip, group chips, menus, notes over a tab, drop overlay), the comparison of two files, and the settings page. One set of tokens in `src/styles/tokens.css` carries all of them.

## Mode

Operate. People come to read an e-invoice or config, find an entry and copy it.

## Audience and job

E-invoice work first (confirmed): developers, support and accounting staff checking XRechnung and ZUGFeRD files against a validator report. Developers reading YAML and JSON second. See PRODUCT.md.

## Constraints

- Syntax colours stay as they are (user).
- Lucide icons stay (user steer).
- Rounded corners, not square (user steer).
- Indent guides: a grey guide for every level, the hovered or selected element's guide in colour (user steer).
- Feels wrong (user): flashy or gimmicky, generic SaaS look, too colourful, the look of a website made from a template, Bootstrap look.
- BMW M is a taste hint only: precision and restraint, nothing of its brand.
- Light and dark mode, WCAG AA, forced colours, reduced motion, keyboard. No network fonts. Large files stay smooth.

## Direction contract

THESIS: The interface is the receipt stamp on a checked invoice: neutral paper and graphite, ruled into small labelled cells, with one violet stamp-pad ink for whatever is checked, current or chosen. It refuses the category's grey chrome with a stock blue accent, and the soft rounded cards of a SaaS dashboard.

OWN-WORLD: The file lies on paper white (dark: graphite paper). The chrome around it, tab strip, toolbar, status bar and settings page, is a cool neutral with a trace of violet, divided by one-pixel rules instead of shadows. Ink is graphite, never pure black. Violet stamp ink is the only hue the chrome owns and does only jobs: selection, focus, pressed and on states, the tab in front, the current change, the hovered or selected indent guide. Corners are rounded at 4 to 6 pixels. Lucide icons in muted graphite. Type is the system UI face at 13, 12 and 11 pixels, code in the system mono.

STORY: Someone opens an invoice and reads at a glance which file it is and how large, in the stamp cells. They paste a validator path, land on the element marked in violet with its guide lit, and copy it from the status bar. In tabs they see which file is in front and which show a stored copy. On the settings page every change confirms itself in one place they can always see.

FIRST VIEWPORT: Tab strip at the top, and the tab in front joins the toolbar. Toolbar: at the left a ruled stamp grid of labelled cells (File, Elements or Entries, Depth), then the search field, the Formatted and Source switch, the fold levels, Wrap, Hide long values, Open in tabs and Copy at the right. Below, the file on paper with line numbers and a grey guide per level, the hovered or selected element's guide in violet. The status bar at the bottom holds the path and Copy element, Copy text, Copy XPath.

FORM: Receipt stamp, position 1 of the grounded list (the user took IMPECCABLE'S PICK over the assigned position 3, Dropout ink), seed: 1fb94c28504d67d8.

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"

## Signature move

The stamp grid: facts about the file sit in ruled cells with a small label above the value, as on an invoice's receipt stamp. It appears in the toolbar of a file, in the toolbar of a comparison (the two files and the changes), and in the header of the settings page, where it also holds the save status.

## Open decisions

- None that block the build. The extension icon stays as it is unless the user asks.
