---
name: Code Language Beautifier
description: Local XML, YAML and JSON files read like a code editor, ruled like the receipt stamp on a checked invoice.
colors:
  paper: "oklch(99.6% 0.0015 290)"
  chrome: "oklch(97.4% 0.003 290)"
  sunken: "oklch(94.8% 0.004 290)"
  raised: "oklch(100% 0 0)"
  hover: "oklch(94.6% 0.005 290)"
  pressed: "oklch(91.8% 0.007 290)"
  line-hover: "oklch(97% 0.004 290)"
  rule-subtle: "oklch(90.5% 0.005 290)"
  rule: "oklch(86.5% 0.006 290)"
  rule-strong: "oklch(77% 0.008 290)"
  guide: "oklch(89% 0.005 290)"
  graphite: "oklch(23% 0.01 290)"
  graphite-muted: "oklch(46% 0.012 290)"
  graphite-faint: "oklch(55% 0.01 290)"
  stamp-ink: "oklch(50% 0.17 292)"
  stamp-ink-text: "oklch(45% 0.17 292)"
  stamp-wash: "oklch(95% 0.026 292)"
  stamp-faint: "oklch(98.3% 0.01 292)"
  stamp-ring: "oklch(50% 0.17 292 / 0.2)"
  selection: "oklch(88% 0.06 292)"
  success-text: "oklch(45% 0.12 155)"
  danger-text: "oklch(45% 0.17 27)"
  danger-wash: "oklch(97% 0.016 27)"
  danger-rule: "oklch(87% 0.06 27)"
  warning-text: "oklch(47% 0.11 65)"
  warning-wash: "oklch(97.5% 0.03 85)"
  warning-rule: "oklch(85% 0.09 80)"
  hit: "oklch(93% 0.1 95)"
  hit-current: "oklch(83% 0.15 75)"
  syntax-tag: "oklch(48% 0.125 250)"
  syntax-prefix: "oklch(50% 0.065 250)"
  syntax-attribute: "oklch(48% 0.16 305)"
  syntax-value: "oklch(48% 0.105 155)"
  syntax-entity: "oklch(52% 0.17 30)"
  syntax-instruction: "oklch(50% 0.13 340)"
typography:
  label:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "11px"
    fontWeight: 400
    lineHeight: "14px"
  body-sm:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: "16px"
  body:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: "20px"
  control:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "13px"
    fontWeight: 500
    lineHeight: "20px"
  title:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "13px"
    fontWeight: 600
    lineHeight: "18px"
    fontFeature: "tnum"
  code:
    fontFamily: "ui-monospace, Cascadia Mono, SF Mono, Menlo, Consolas, Liberation Mono, monospace"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: "20px"
    fontFeature: "liga 0"
  code-sm:
    fontFamily: "ui-monospace, Cascadia Mono, SF Mono, Menlo, Consolas, Liberation Mono, monospace"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: "16px"
rounded:
  radius-sm: "4px"
  radius: "6px"
spacing:
  space-1: "4px"
  space-2: "8px"
  space-3: "12px"
  space-4: "16px"
  space-6: "24px"
components:
  button:
    backgroundColor: "transparent"
    textColor: "{colors.graphite}"
    typography: "{typography.control}"
    rounded: "{rounded.radius}"
    padding: "0 8px"
    height: "28px"
  button-hover:
    backgroundColor: "{colors.hover}"
  button-active:
    backgroundColor: "{colors.pressed}"
  button-on:
    backgroundColor: "{colors.stamp-wash}"
    textColor: "{colors.stamp-ink-text}"
  icon-button:
    textColor: "{colors.graphite-muted}"
    rounded: "{rounded.radius}"
    size: "28px"
  outline-button:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.graphite}"
    rounded: "{rounded.radius}"
    padding: "0 8px"
    height: "28px"
  segmented:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.graphite-muted}"
    rounded: "{rounded.radius}"
    padding: "2px"
    height: "28px"
  segmented-thumb:
    backgroundColor: "{colors.stamp-wash}"
    textColor: "{colors.stamp-ink-text}"
    rounded: "{rounded.radius-sm}"
  stamp-cell:
    padding: "0 16px"
    height: "48px"
  stamp-label:
    textColor: "{colors.graphite-muted}"
    typography: "{typography.label}"
  stamp-value:
    textColor: "{colors.graphite}"
    typography: "{typography.title}"
  search-field:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.graphite}"
    typography: "{typography.code-sm}"
    rounded: "{rounded.radius}"
    padding: "0 2px 0 8px"
    height: "28px"
  input:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.graphite}"
    typography: "{typography.body}"
    rounded: "{rounded.radius}"
    padding: "0 8px"
    height: "28px"
  toolbar:
    backgroundColor: "{colors.chrome}"
    typography: "{typography.body}"
    padding: "10px 16px"
    height: "48px"
  status-bar:
    backgroundColor: "{colors.chrome}"
    textColor: "{colors.graphite-muted}"
    typography: "{typography.body-sm}"
    padding: "0 4px 0 12px"
    height: "32px"
  tab:
    backgroundColor: "transparent"
    textColor: "{colors.graphite-muted}"
    rounded: "{rounded.radius}"
    height: "32px"
  tab-front:
    backgroundColor: "{colors.chrome}"
    textColor: "{colors.stamp-ink-text}"
  options-list:
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.radius}"
  option-row:
    padding: "12px 16px"
  save-state-saved:
    textColor: "{colors.stamp-ink-text}"
    typography: "{typography.title}"
---

# Design System: Code Language Beautifier

## Overview

**Creative North Star: "The Receipt Stamp"**

The pages look like the receipt stamp on a checked invoice. The file lies on paper. The chrome around it is a cool neutral with a trace of violet, ruled into small labelled cells by one-pixel lines. One violet stamp-pad ink marks whatever is checked, current or chosen, and nothing else. The interface recedes so the file can be read, found and copied.

Every colour is an OKLCH pair written once with `light-dark()` in `src/styles/tokens.css`, so light and dark mode share one set of names and follow the browser. The frontmatter carries the light values. The dark values sit beside them in the same `light-dark()` pair and in the sidecar. Every text colour meets WCAG AA (4.5:1) on each surface it can sit on, in both modes. Faint text is kept to punctuation and hints and meets 3:1.

The world refuses grey chrome with a stock blue accent, the soft rounded cards and lifted shadows of a SaaS dashboard, anything flashy, colourful or gimmicky, and the Bootstrap look.

**Key Characteristics:**
- Paper for the file, chrome for the bars, a sunken strip for the tabs.
- One-pixel rules divide the chrome. Shadows are kept for things that float.
- One stamp ink, used only for state. Violet unless the user picks another.
- The stamp grid of labelled cells starts every toolbar and the settings header.
- System UI type at 11, 12 and 13 px. Mono only for the file, paths and searches.
- Corners of 4 and 6 px.
- Short motion that carries state, switched off under reduced motion.

## Colors

A near-colourless paper and graphite world with a single ink, while the file keeps its own syntax colours. The ink is violet by default. The setting Accent colour swaps it for blue, teal, green or pink.

### Primary
- **Stamp Ink** (`oklch(50% 0.17 292)`, dark `oklch(73% 0.13 292)`): the ink of the stamp pad. Focus ring, caret, checkbox accent, the frame of a focused field, the indent guide of the hovered or selected element, the frame of the current change in a comparison, the drop target and the drop line between tabs.
- **Other inks** (hue 255 blue, 200 teal, 150 green, 350 pink): every ink token keeps its lightness and takes the chosen hue, so text in the ink stays AA in both modes. Blue, teal and green get less chroma, as much as sRGB holds at that lightness: `0.145`, `0.075` and `0.12` in light mode. Teal and green also get less in the dark washes. `tokens.css` sets the hue and chroma of each ink and works out the tokens from them.
- **Stamp Ink Text** (`oklch(45% 0.17 292)`, dark `oklch(82% 0.09 292)`): the same ink set as text. The pressed or on button, the switched-on segment, the name of the tab in front, the selected element's line numbers, the switches of a stored search, and the "Saved" note on the settings page.
- **Stamp Wash** (`oklch(95% 0.026 292)`, dark `oklch(29.5% 0.055 292)`): behind on states and the selected element's tag lines, the segmented thumb, and the chosen row of the search history.
- **Stamp Faint** (`oklch(98.3% 0.01 292)`, dark `oklch(20.5% 0.02 292)`): the body of the selected element, under its children.
- **Stamp Ring** (`oklch(50% 0.17 292 / 0.2)`, dark at 0.3 alpha): the 3 px halo around a focused search field or input.
- **Selection** (`oklch(88% 0.06 292)`, dark `oklch(39% 0.1 292)`): selected text.

### Neutral
- **Paper** (`oklch(99.6% 0.0015 290)`, dark `oklch(18% 0.006 290)`): the page under the file, and the inside of fields, switches and the settings lists.
- **Chrome** (`oklch(97.4% 0.003 290)`, dark `oklch(21.5% 0.007 290)`): toolbar, status bar, settings header, the tab in front.
- **Sunken** (`oklch(94.8% 0.004 290)`, dark `oklch(16% 0.006 290)`): the tab strip.
- **Raised** (`oklch(100% 0 0)`, dark `oklch(25% 0.008 290)`): floating layers such as the search history, menus and popovers.
- **Hover and Pressed** (`oklch(94.6% 0.005 290)` and `oklch(91.8% 0.007 290)`): control feedback. **Line Hover** (`oklch(97% 0.004 290)`) tints the tag lines under the pointer.
- **Rules** (subtle `oklch(90.5% 0.005 290)`, default `oklch(86.5% 0.006 290)`, strong `oklch(77% 0.008 290)`): subtle divides the chrome and the stamp cells, default frames controls, strong is the hover frame and the scrollbar.
- **Guide** (`oklch(89% 0.005 290)`, dark `oklch(30.5% 0.008 290)`): the grey indent guide drawn for every level.
- **Graphite** (`oklch(23% 0.01 290)`, dark `oklch(92.5% 0.005 290)`): body ink. **Graphite Muted** (`oklch(46% 0.012 290)`) for labels, idle controls and icons. **Graphite Faint** (`oklch(55% 0.01 290)`) for punctuation, placeholders and hints only.

### Outcomes and search
- **Success, Danger and Warning** text, wash and rule tokens report outcomes only: a copy that worked or failed, a file that is not well-formed, a tab that shows a stored copy.
- **Hit and Hit Current** (`oklch(93% 0.1 95)` and `oklch(83% 0.15 75)`): amber search matches, with the matching marks in the scrollbar strip. Amber stays with search so it never competes with the stamp ink.

### Syntax
Tag `oklch(48% 0.125 250)`, prefix `oklch(50% 0.065 250)`, attribute `oklch(48% 0.16 305)`, value `oklch(48% 0.105 155)`, entity `oklch(52% 0.17 30)`, processing instruction `oklch(50% 0.13 340)`. Each mode keeps one lightness so no colour shouts. These are the product's own and are not part of the stamp world.

### Named Rules
**The One Ink Rule.** The ink, violet unless the user picks another, is the only hue the chrome owns, and it only marks state: focus, selection, on and pressed, the tab in front, the current change, the lit guide and the saved note. If an inked thing on screen is not checked, current or chosen, it is wrong. The swatches of the setting Accent colour are the one exception, as each shows its own ink.

**The Graphite Rule.** Ink is graphite with a trace of violet. Nothing in the interface is pure black or pure grey.

**The Untouched Syntax Rule.** The syntax colours stay as they are. A restyle of the chrome never moves them, even the violet of attribute names.

## Typography

**UI Font:** the system UI face (`system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`). No network fonts ship.
**Code Font:** the system mono (`ui-monospace, "Cascadia Mono", "SF Mono", Menlo, Consolas, "Liberation Mono", monospace`) with ligatures off and a tab size of 4.

### Hierarchy
- **Title** (600, 13px, 18px): stamp values, the settings title, settings group titles. Numbers use tabular figures.
- **Control** (500, 13px, 20px): buttons, segment labels, setting names, the comparison's file names.
- **Body** (400, 13px, 20px): the toolbar, banners, notes, menus.
- **Body Small** (400, 12px, 16px): the status bar, setting descriptions, the settings footer, history headings.
- **Label** (400, 11px, 14px): the stamp labels and the settings subtitle, in Graphite Muted.
- **Code** (400, 13px, 20px): the file, line numbers and the tree.
- **Code Small** (12px): the search input, search history, the path in the status bar and the search switches.

### Named Rules
**The Three Sizes Rule.** Type comes in 11, 12 and 13 px. Hierarchy comes from weight and colour, never from a bigger size.

**The Mono Means File Rule.** Mono is for text of the file and text into the file: the code, paths, XPaths and searches. Labels, buttons and settings are in the UI face.

## Layout

Spacing sits on a 4 px grid (`space-1` 4, `space-2` 8, `space-3` 12, `space-4` 16, `space-6` 24). Controls are 28 px high, small controls 24 px. Icons are 16 px, small icons 14 px. The toolbar is at least 48 px high with 10 px by 16 px padding. The status bar is 32 px and fixed to the bottom. Tabs are 32 px high, up to 240 px wide.

The page of tabs stacks the sunken tab strip, the toolbar and the file, with the status bar fixed below. Tab strip and toolbar stay sticky. The toolbar wraps its controls onto a second row before it squeezes them.

**The Stamp Grid Rule.** Facts about the file sit in ruled cells: a label in 11 px Graphite Muted above a value in 13 px semibold Graphite. Cells have 16 px side padding and a subtle rule between them, and their rules run the full height of the bar. The file view shows File, Elements or Entries, and Depth. The comparison shows the two files and the changes. The settings header shows Version and Changes on the right. The file name cell gives up its room first and ends in an ellipsis.

The settings page is one 680 px column on paper under a full-width sticky header. Settings sit in ruled lists, one per group, with 24 px between groups.

**The Indent Guide Rule.** Each level of the tree indents by 3ch. Its children sit in a box whose left rule is the indent guide, drawn in grey under the parent's opening bracket. The guide of the hovered or selected element takes the stamp ink. Hover tints appear at once and fade out, so a moving pointer leaves a short trail.

## Elevation & Depth

The chrome is flat. Bars, cells, lists and the tab strip are told apart by tone (paper, chrome, sunken) and by one-pixel rules. A dark-mode top edge highlight (`oklch(100% 0 0 / 0.06)`) is the only inner light.

**Shadow Vocabulary:**
- `--shadow-sm` (`0 1px 2px` in the shadow colour, `oklch(0% 0 0 / 0.08)` light and `/ 0.5` dark): the base of a raised layer.
- `--shadow-raised` (`inset 0 1px 0` edge highlight plus `--shadow-sm`), then `0 4px 12px -4px` the shadow colour: the search history, the search hint, the token hint (what a prefix stands for) and the notice of the page of tabs.
- `0 6px 16px -6px` the shadow colour on top of `--shadow-raised`: menus, such as the menu of a tab.
- `0 0 0 3px` Stamp Ring: the focus halo of a field. It is a ring, not elevation.

**The Rules Not Shadows Rule.** Toolbar, status bar, tab strip, settings header and lists are divided by one-pixel rules. A shadow appears only under a layer that floats over the file and closes again.

## Shapes

Corners are rounded, never square and never soft. Small radius (4px) for things inside a control or a line: segment buttons and the thumb, search switches, crumbs, group chips, history rows, tree lines, the current change. Default radius (6px) for whole controls and boxes: buttons, the segmented frame, fields, the settings lists, banners, menus and the top corners of tabs. A 1 or 2 px radius is kept for hairline marks such as word changes and search marks, and 50% for dots.

Borders are one pixel. Dashed borders mean something is uncertain or open: a file read only in part, skipped lines in a comparison, and the 2 px dashed drop target.

## Components

### Buttons
Quiet until touched. Transparent at 28 px with 6 px corners and 500 weight UI text. Hover takes Hover, press takes Pressed and scales to 0.96. An on or pressed toggle (`aria-pressed`) takes Stamp Wash with Stamp Ink Text. Disabled drops to 50% opacity. The focus ring starts 5 px out and settles at 2 px.
- **Icon button:** square 28 px, Lucide icon in Graphite Muted, Graphite on hover.
- **Outline button:** the one framed action of a bar, such as Copy. Paper with a Rule frame, Rule Strong on hover. Flat, like the rules around it.
- **Copy feedback:** for a moment the button turns Success or Danger and its icon pops in.

### Segmented switch
A ruled box of equal columns on paper, 28 px high with 2 px padding and a Rule frame. One thumb of Stamp Wash sits under the chosen button and slides to the next one along `translate` with the default duration and ease-out. The chosen label turns Stamp Ink Text, the others stay Graphite Muted. Used for Formatted and Source, the comparison layout and every choice on the settings page, with `--segment-count` and `--segment-index` set for more than two choices.

### Stamp
The signature component. A description list (`dl`) with one `dt` label and one `dd` value per cell, so screen readers read each pair. It starts the toolbar of a file and of a comparison and fills the right side of the settings header.

### Search field
Paper, Rule frame, 6 px corners, Code Small input. Hover takes Rule Strong. Focus turns the frame and the search icon Stamp Ink and adds the 3 px Stamp Ring halo instead of the focus ring. No match turns the frame Danger Rule and the counter Danger Text. Match case, whole word and regular expression are 22 px switches in mono, Stamp Ink Text when on.

### Inputs
The number field and the language list copy the search field: Paper, Rule frame, Stamp Ink frame and halo on focus.

### Tabs
Tabs sit on the sunken strip, Graphite Muted, with rounded top corners. The tab in front takes Chrome and a subtle frame, covers the strip's rule and runs into the toolbar, and its name takes Stamp Ink Text. Group colours are the user's own and show as a 2 px line under the group's tabs and a tinted chip.

### Status bar
Chrome, 32 px, a subtle rule on top, Body Small in Graphite Muted. The path is a row of mono crumbs in the tag colour with the last one in semibold. Copy element, Copy text and Copy XPath sit on the right as 24 px buttons with 14 px icons.

### Settings header and save state
A full-width sticky Chrome bar with a subtle rule below. The 24 px icon, the title and the subtitle on the left. A stamp on the right with Version and Changes. The Changes cell shows "Saved automatically" in Graphite Muted. After a change, the saved note fades in over it in Stamp Ink Text, in the same place, and the cell keeps the width of the longer text so nothing moves.

### Settings lists
Each group is a box with a subtle rule and 6 px corners. Rows have 12 by 16 px padding and a subtle rule between them. The setting name is Control, its description Body Small in Graphite Muted, the control on the right.

### Banners
A file that is not well-formed gets a banner with Danger Wash, a Danger Rule frame and a Danger Text title, entering with the slide-in. The excerpt sits on Paper in Code Small.

### Motion
Colour changes take 120 ms, movement and fades 200 ms, entrances 320 ms. Ease-out (`cubic-bezier(0.22, 1, 0.36, 1)`) for movement and a gentle ease-in-out (`cubic-bezier(0.4, 0, 0.2, 1)`) for fades. Switching between Formatted and Source cross-fades the page with a view transition while toolbar and status bar stay still. Under `prefers-reduced-motion: reduce` all three durations become 0 ms, which also stops the animations started from script, and smooth scrolling is off.

### Forced colours
In forced colours mode backgrounds become the page colour, so state moves to outlines. Pressed buttons and segments, the tab in front, the selected element's tag lines and the current match get a 1 px Highlight outline. The focused search field gets a 2 px Highlight outline. Search hits use Mark and the current hit Highlight. Fold toggles keep CanvasText.

## Do's and Don'ts

### Do:
- **Do** write every colour once in `tokens.css` as an OKLCH `light-dark()` pair, and check AA contrast in both modes.
- **Do** keep the stamp ink for state: focus, selection, on, the tab in front, the current change, the lit guide and the saved note.
- **Do** start a bar that describes a file with the stamp grid: 11 px label above a 13 px semibold value, cells ruled with Rule Subtle.
- **Do** divide chrome with one-pixel rules (Rule Subtle) and tone steps from Paper to Chrome to Sunken.
- **Do** draw a grey guide for every indent level and light only the hovered or selected element's guide in the stamp ink.
- **Do** use the segmented switch with its sliding thumb for every choice between two to four options.
- **Do** keep type at 11, 12 and 13 px, with mono only for the file, paths and searches.
- **Do** round controls and boxes at 6 px and parts inside them at 4 px.
- **Do** take every duration from the motion tokens, so reduced motion turns it off.
- **Do** give every state a forced colours outline when it is shown by a background.
- **Do** use Lucide icons in Graphite Muted at 16 or 14 px.

### Don't:
- **Don't** use violet as decoration, a brand fill or a heading colour in the chrome. The syntax colours and the user's group colours are not chrome and keep their own hues.
- **Don't** change the syntax colours.
- **Don't** put a shadow on the toolbar, status bar, tab strip, settings header or lists. Shadows belong only to layers that float and close.
- **Don't** use pure black ink, a stock blue default accent, or a second accent hue in the chrome.
- **Don't** make soft rounded cards. Corners stay at 4 and 6 px.
- **Don't** set UI labels, buttons or settings in mono, and don't set the file in the UI face.
- **Don't** add a type size outside 11, 12 and 13 px for the chrome.
- **Don't** use amber for anything but search hits.
- **Don't** load a network font, icon or image.
- **Don't** add motion that carries no state, or a duration that bypasses the tokens.
