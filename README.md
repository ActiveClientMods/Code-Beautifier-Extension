# Local XML Beautifier

A small Microsoft Edge extension that turns local `.xml` files into a readable view: syntax highlighting, indentation, coloured indent guides, folding, search and one-click copying of formatted XML.

It runs only on local XML files, needs no permissions, makes no network requests and stores nothing.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshot-dark.png">
  <img alt="A UBL e-invoice shown by the extension" src="docs/screenshot-light.png">
</picture>

## Features

- **Readable at a glance:** tags, attributes, values, namespaces, entities, comments and CDATA each get their own colour. Long opening tags put one attribute per line. Light and dark mode follow Edge.
- **Folding:** fold any element, everything inside it (Alt+click), or the whole file to a depth (Levels 1 to 5). Large files open partly folded and draw folded parts only when you open them, so even tens of thousands of elements stay fast.
- **Search (Ctrl+F):** finds tag names, attributes and text, also inside folded parts, which Edge's own search can't see. Each match is unfolded, highlighted and scrolled into view.
- **Orientation:** hovering a line highlights its element's opening and closing tag. The bar at the bottom shows its path, such as `Invoice › cac:InvoiceLine[3] › cbc:ID`.
- **Copying:** copy the whole file or one element as formatted XML, or the selected element's XPath.
- **Broken files:** a banner shows Edge's error with line and column, and the view marks where Edge stopped reading.
- **Faithful formatting:** content inside `xml:space="preserve"` (for example `<w:t>` in Word files) is kept exactly as it is. Copy output parses back to the same XML.

## Install

The extension is written in TypeScript, so it is built once before Edge can load it. You need [Node.js](https://nodejs.org) 18 or later.

1. Build it:

   ```
   npm install
   npm run build
   ```

   This creates the `dist` folder, which is the extension Edge loads.

2. Open `edge://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and choose the `dist` folder.
4. Click **Details** on the new extension and turn on **Allow access to file URLs**. Without it, Edge doesn't run extensions on local files.
5. Open any `.xml` file in Edge, by dragging it into a tab or with Ctrl+O.

After changing the code, run `npm run build` again and click **Reload** on `edge://extensions`. Edge may show a banner about developer-mode extensions. That's expected for extensions you load yourself.

The extension also works in Chrome and other Chromium browsers the same way.

## Using it

| Action | What it does |
| --- | --- |
| Hover a line | Highlights the element it belongs to and shows its path in the bottom bar |
| Click an opening or closing tag | Selects the element. Click again or press Esc to deselect. |
| ▾ / ▸ arrow, or the `…` badge | Folds or unfolds. **Alt+click** does the same for everything inside. |
| Expand all, Collapse all, Levels 1 to 5 | Folds the whole file to that depth |
| Search box or **Ctrl+F** | Searches tags, attributes and text. **Enter** and **Shift+Enter** (or F3) go to the next and previous match, **Esc** clears. |
| Path in the bottom bar | Click a name to jump to that element |
| Copy | Copies the whole file, formatted (in Source view: as Edge read it) |
| Copy element | Copies the selected element, formatted |
| Copy XPath | Copies the selected element's path, for example `/Invoice/cac:InvoiceLine[3]/cbc:ID` |
| Source | Shows the unformatted XML |
| Wrap | Switches line wrapping on or off |

XPaths use the names as they appear in the file, with their prefixes. Elements in a default namespace (no prefix) need a namespace mapping in most XPath tools.

## Privacy

- **Permissions:** none. The manifest only lets the script run on pages whose address matches `file:///*.xml`, so it can't see websites, other tabs or your history.
- **Code:** one content script. It reads the XML Edge has already loaded in the tab and draws the view. It makes no network requests, saves nothing and sends no messages. Besides the page it only uses the clipboard, and only when you click a Copy button.
- **Updates:** an extension loaded this way never updates by itself.

The built `dist/content.js` is not minified, so you can read exactly what runs.

## Customising

- **More file types** (`.xsd`, `.xslt`, `.config`, `.csproj`, …): add patterns such as `"file:///*.xsd"` to `"matches"` in `src/manifest.json`. Files Edge shows as plain text (like `.config`) work too, and their error banner also quotes the broken line.
- **Behaviour:** `src/settings.ts` sets the copy indentation, how long text may be before it moves to its own line, when attributes go one per line and how much is unfolded when a file opens.
- **Colours and indent width:** the variables at the top of `src/viewer.css`.

Rebuild and reload the extension after a change.

## Limitations

- The view is built from what Edge parsed, not from the raw bytes. So Source view and Copy show the file as Edge read it: `<a></a>` may come back as `<a/>` and character references like `&#169;` become the character. The XML content is the same.
- A `<!DOCTYPE …>` line is usually not shown, because Edge's own viewer drops it before the extension runs. Its entities and default attributes are still applied.
- Empty files, and files with an error before the first element, are left to Edge's own error page. Edge runs no extension scripts on them.
- Files that start with an XSLT stylesheet instruction (`<?xml-stylesheet type="text/xsl" href="…"?>`) show a **blank page**. Edge stops building the page at that line and refuses to load a local `.xsl` file, and it runs no extension scripts there either. Remove that line to view the file. Edge has deprecated XSLT, so this should go away once Edge removes it. A CSS stylesheet instruction (`type="text/css"`) is fine.
- Very large files open partly folded to stay fast. **Expand all** on them can take a few seconds.

## Development

```
src/
  main.ts            entry point of the content script
  parsed-file.ts     takes the XML Edge parsed, and its parse error
  settings.ts        tunable numbers
  xml/               rules for XML text, no drawing
    nodes.ts         node type checks and tree walking
    markup.ts        escaping and markup of comments, CDATA and the like
    whitespace.ts    xml:space handling and indentation of text
    layout.ts        whether an element goes on one line or several
    format.ts        formatted text for the Copy buttons
    xpath.ts         XPath of an element
  view/              the page
    viewer.ts        builds the page: toolbar, error banner, Source view
    tree-view.ts     the foldable tree
    syntax.ts        highlighted tags, attributes and text
    search.ts        search box and highlighting
    status-bar.ts    bottom bar, hover, selection, Copy element and Copy XPath
    error-banner.ts  the banner shown for broken files
    classes.ts       CSS class names used by viewer.css
    dom.ts, clipboard.ts, plural.ts  small helpers
  manifest.json, viewer.css
samples/         XML files for trying it out (see below)
tests/           end-to-end test in Edge, sample generator
build.mjs        bundles src/ into dist/ with esbuild
```

| Command | What it does |
| --- | --- |
| `npm run build` | Builds `dist/` |
| `npm run watch` | Rebuilds on every change |
| `npm run typecheck` | Checks types (strict mode) |
| `npm run lint` | Type check, ESLint (including deprecated APIs and TSDoc syntax) and formatting check |
| `npm run format` | Formats the code with Prettier |
| `npm test` | Builds, then runs the end-to-end test |

### Tests

`npm test` starts Edge in the background with the built extension and checks every sample: no script errors, correct element counts, error banners for broken files, folding, Source view, Wrap, selection, search (including matches in folded parts), Copy XPath, and that Copy and Copy element give back the same XML. Screenshots in light and dark mode and the copied text of each sample are written to `tests/out`.

The test needs Node.js 22.12 or later and Microsoft Edge. Run a subset with `npm test -- soap` (files whose name contains "soap"). Set `EDGE_PATH` if Edge is not installed in the default location.

## Samples

| File | What it shows |
| --- | --- |
| `einvoice-ubl-simple.xml` | A short UBL 2.1 e-invoice (Peppol BIS Billing 3.0): parties, payment, VAT, two lines |
| `einvoice-xrechnung-ubl-large.xml` | A 150-line XRechnung 3.0 invoice: three VAT categories, allowances and charges, deposit, Skonto terms, an embedded CSV attachment |
| `sample.xml` | Small order export written on one line: indentation, a stylesheet instruction, CDATA, entities |
| `soap-envelope.xml` | SOAP 1.2 with WS-Security: many prefixes, a redefined and undeclared default namespace, long tags |
| `atom-feed.xml` | Atom feed with embedded XHTML (Edge skips its own viewer for this), escaped HTML, mixed content |
| `maven-pom.xml` | Deep build file with comments, `${…}` placeholders and many same-named siblings |
| `invoice-schema.xml` | XML Schema with nested types, multi-line documentation and regex patterns |
| `xslt-stylesheet.xml` | An XSLT stylesheet as data: XPath with `&lt;` and `&amp;`, `{…}` attribute templates |
| `word-document.xml` | WordprocessingML (the XML inside a .docx): many namespaces, `xml:space="preserve"`, math, a table |
| `doctype-entities.xml` | Internal DTD: entities and default attribute values, character references |
| `unicode-and-whitespace.xml` | Non-ASCII names, right-to-left text, emoji, tabs and newlines in attributes, preserved whitespace |
| `encoding-latin1.xml`, `encoding-utf16-bom.xml` | Files that are not UTF-8 |
| `svg-drawing.xml` | An SVG image saved as .xml |
| `deep-nesting.xml` | 40 levels: indent guide colours, Levels buttons, Alt+click |
| `large-catalog.xml` | About 24,000 elements: opens partly folded |
| `broken*.xml` | One error each: tag mismatch, bare `&`, cut-off file, unbound prefix, duplicate attribute, two root elements |
| `limitation-*.xml` | The cases from Limitations where Edge doesn't let the extension run |

`python tests/generate-samples.py` re-creates the generated ones (encodings, deep nesting, the large catalogue, the large e-invoice and the empty file).

## License

[MIT](LICENSE)
