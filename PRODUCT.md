# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary: people who check and debug e-invoices. Developers who build e-invoicing integrations, and support and accounting staff, open XRechnung (UBL) and ZUGFeRD / Factur-X (CII) files from their disk to find what a validator (KoSIT, Schematron) complains about, read it and copy what they need (confirmed).

Secondary: developers who read YAML configs (Kubernetes, GitHub Actions) and JSON API responses, and use the extension as a better built-in viewer (from the samples and docs).

## Product Purpose

A browser extension for Edge, Chrome and Firefox that replaces the browser's plain view of local `.xml`, `.yaml`, `.yml` and `.json` files, and of JSON, XML and YAML responses of web servers, with one that reads like a code editor: highlighted, indented, foldable and searchable, with paths and queries, tabs for several files, and a comparison of two files.

Success: someone with an e-invoice and a validator report goes from the report's path to the element, reads it in context and copies it, faster and with more confidence than in a text editor (inferred from the features and samples).

## Positioning

It works on the file or response where it already is, the browser's own view of it, with no network access and no permission the browser warns about when it is installed. Access to websites is optional, and the browser asks before giving it. It knows e-invoices: validator paths go straight to the element, embedded PDF and CSV attachments get Open and Save, and long base64 values hide behind a badge, so an invoice with an embedded PDF reads like one without.

## Operating Context

Files are opened from the file system by double-click, by dragging into a tab or with Ctrl+O, often several invoices at once in tabs, and compared with a corrected copy. A validator report or ERP software sits next to it. Light and dark mode are both used. The interface is in English and German, the invoice content mostly German (from the docs and samples). Windows is the main desktop (inferred from the docs and paths).

## Capabilities and Constraints

- Surfaces: the view of one file (toolbar, formatted tree or source, status bar with the path), the page of tabs (tab strip with pinned tabs and coloured groups, menus, notes over a tab), the comparison of two files (side by side or inline), and the settings page.
- Manifest V3 for Edge and Chrome 123+ and Firefox 140+, with a manifest for each.
- No network access: every font, icon and image ships inside the extension.
- Large files (24,000 elements and more) must stay smooth. Styles must not add layout or paint cost per line.
- The view's styles are injected into the pages of local files and responses, scoped under `.xb-root` and in cascade layers.
- Terms used in the interface: file, tab, group, entry, element, value, path, XPath, query, Formatted, Source, Copy, fold, pinned lines, stored copy.

## Brand Commitments

- Name: Code Language Beautifier.
- The syntax colours of tags, attributes, values, keys and the other tokens stay as they are (confirmed).
- Nothing in the repository, the interface or the store listings names the tools it was built with.

## Evidence on Hand

- Sample files in `samples/`: XRechnung 3.0 and Peppol UBL invoices, ZUGFeRD EN 16931 and EXTENDED, SOAP, Atom, Maven, XSD, XSLT, WordprocessingML, Kubernetes, GitHub Actions, API responses, broken files of each language.
- Screenshots of every surface in light and dark mode in `docs/images/`, made by `bun run screenshots`.
- No user numbers, testimonials or reviews exist. None may be invented.

## Product Principles

1. The file is the work. The interface around it recedes and gives the code the room.
2. Exact before pretty. What is copied is what is shown, values stay as written, and line numbers match the copied text.
3. Private by construction. Nothing leaves the device, and the interface never suggests otherwise.
4. Earned familiarity. Editor conventions (line numbers, folding, Ctrl+F, F3, F7, tabs) work as people expect.
5. Meaning, not decoration. Colour and motion carry state or meaning, never ornament.

## Accessibility & Inclusion

Text meets WCAG AA contrast in light and dark mode, Windows high contrast is respected, reduced motion turns animation off, and everything works with the keyboard with a visible focus ring (from the docs).
