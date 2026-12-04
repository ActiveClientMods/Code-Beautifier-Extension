# Local XML Beautifier (Edge extension)

Opens local `.xml` files in Edge with syntax highlighting, indentation, coloured indent guides, folding and matching-tag highlight.

## Install (about 1 minute)

1. Unzip this folder somewhere permanent, for example `Documents\xml-beautifier`. Edge loads it from that location, so don't delete it afterwards.
2. Open `edge://extensions`.
3. Turn on **Developer mode** (switch on the left, or at the bottom of the page).
4. Click **Load unpacked** and choose the `xml-beautifier` folder (the one that contains `manifest.json`).
5. Click **Details** on the new extension and turn on **Allow access to file URLs**. Without this, Edge won't run it on local files.
6. Open any `.xml` file in Edge, either by dragging it into a tab or with Ctrl+O.

Edge may sometimes show a banner saying that developer-mode extensions are turned on. That's expected for extensions you load yourself; just close it.

## Using it

|                                        |                                                                                                                                                                                         |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hover any line                         | The innermost element it belongs to lights up: its opening tag, its closing tag and its indent guide. The bar at the bottom shows its path, e.g. `orders › order[2] › items › item[1]`. |
| Click an opening or closing tag        | Selects that element (it stays highlighted). Click it again, or press Esc, to deselect.                                                                                                 |
| ▾ / ▸ arrow, or the `…` badge          | Fold or unfold. **Alt+click** folds or unfolds everything inside as well.                                                                                                               |
| Expand all · Collapse all · Levels 1–5 | Fold the whole file to that depth.                                                                                                                                                      |
| Path in the bottom bar                 | Click a name to jump to that element.                                                                                                                                                   |
| Copy                                   | Copies the whole file, formatted (in Source view: as-is).                                                                                                                               |
| Copy element                           | Copies the selected element, formatted.                                                                                                                                                 |
| Source                                 | The unformatted XML.                                                                                                                                                                    |
| Wrap                                   | Switches line wrapping on or off.                                                                                                                                                       |

Colours follow Edge's light/dark setting.

**Whitespace:** indentation is added and removed freely, except inside elements with `xml:space="preserve"` (for example `<w:t>` in Word files or `<pre>` in XHTML). Their content is shown and copied exactly as it is, including leading and trailing spaces and line breaks.

**Broken XML:** a red banner shows Edge's error message with the line and column. Edge stops reading at the first error, so the view shows everything up to that point, marked where reading stopped. Closing tags that may not exist in the file appear faded and underlined.

## What it can access

- **`manifest.json`**: the extension has no permissions apart from running on pages whose address matches `file:///*.xml` (local XML files). It can't see websites, other tabs, your history or anything else.
- **`content.js`**: the only code it runs. It reads the XML that Edge has already loaded in that tab and draws the view. It makes no network requests and saves nothing. It sends nothing anywhere, and it uses no APIs beyond the page itself and the clipboard (only when you click Copy).
- **`viewer.css`**: styles only.

An extension loaded this way never updates by itself. It changes only if you edit these files and click **Reload** on `edge://extensions`.

## Customising

- **Other file types** (`.xsd`, `.xslt`, `.config`, `.csproj`, …): add patterns to `"matches"` in `manifest.json`, e.g. `"file:///*.xsd"`, then click **Reload**. Files that Edge shows as plain text (like `.config`) work too, and the error banner then also quotes the broken line.
- **Behaviour:** the settings at the top of `content.js` control the copy indentation, how long text can be before it moves to its own line, when attributes go one per line, and how much is unfolded when a file opens.
- **Colours and indent width:** the variables at the top of `viewer.css`.

## Limitations

- For `.xml` files, the view is built from what Edge parsed, not from the raw bytes. So the Source view and Copy show it as Edge read it: `<a></a>` may come back as `<a/>`, quotes become `"`, and character references like `&#169;` become the character. The XML content is the same.
- A `<!DOCTYPE …>` line is usually not shown, because Edge's own viewer discards it before the extension runs. Its entities and default attributes are still applied.
- Files that are empty, or have no XML at all before the first error, are left to Edge's own error page. Edge runs no extension scripts on them.
- Files that start with an XSLT stylesheet instruction (`<?xml-stylesheet type="text/xsl" href="…"?>`) show a **blank page**. Edge stops building the page at that line, refuses to load a local `.xsl` file and runs no extension scripts there. Remove that line (or open a copy without it) to view the file. Edge has deprecated XSLT, so this should go away once Edge removes it. A CSS stylesheet instruction (`type="text/css"`) is fine.
- Very large files (tens of thousands of elements) open partly folded to stay fast. **Expand all** on them can take several seconds.

## Samples

The `samples` folder has files for trying the viewer out. Open them in Edge after installing.

| File | What it shows |
| --- | --- |
| `sample.xml` | Small order export written on one line: indentation, a stylesheet PI, CDATA, entities, a multi-line text block |
| `soap-envelope.xml` | SOAP 1.2 with WS-Security: many namespace prefixes, a redefined and undeclared default namespace, long tags with one attribute per line |
| `atom-feed.xml` | Atom feed with embedded XHTML (Edge skips its own viewer for this), escaped HTML, mixed text and elements |
| `maven-pom.xml` | Realistic deep build file with comments, `${…}` placeholders and many same-named siblings (`dependency[7]` in the path bar) |
| `invoice-schema.xml` | XML Schema: nested types, multi-line documentation, regex patterns with escaped characters |
| `xslt-stylesheet.xml` | An XSLT stylesheet as data: XPath with `&lt;`/`&amp;`, `{…}` attribute templates, XHTML output elements |
| `word-document.xml` | WordprocessingML (the XML inside a .docx): 15 namespaces, `xml:space="preserve"` runs, math, a table |
| `doctype-entities.xml` | Internal DTD: entities are expanded and default attribute values filled in; character references |
| `unicode-and-whitespace.xml` | Non-ASCII names, RTL text, emoji, tabs/newlines in attributes, `xml:space="preserve"` blocks, long text, PIs and comments outside the root |
| `encoding-latin1.xml`, `encoding-utf16-bom.xml` | Files that are not UTF-8 |
| `svg-drawing.xml` | An SVG image saved as .xml (Edge would otherwise draw the picture) |
| `deep-nesting.xml` | 40 levels: indent guide colours, Levels buttons, Alt+click |
| `large-catalog.xml` | About 24,000 elements: opens partly folded; Expand all |
| `broken*.xml` | One well-formedness error each: tag mismatch, bare `&`, cut-off file, unbound prefix, duplicate attribute, two root elements |
| `limitation-*.xml` | The cases listed under Limitations, where Edge does not let the extension run |

`tests/generate-samples.py` re-creates the encoding, deep-nesting, large and empty samples.

## Running the tests (optional)

The `tests` folder is not needed by the extension. It starts Edge in the background with the extension loaded and checks every sample: no script errors, correct element counts, error banners for broken files, folding, Source view, Wrap, selection, and that **Copy** gives back the same XML. It needs [Node.js](https://nodejs.org) 18 or later.

```
cd tests
npm install
npm test                  # all samples
npm test -- soap          # only files whose name contains "soap"
```

Screenshots (light and dark) and the copied text of each sample are written to `tests/out`. If Edge is not in the default location, set `EDGE_PATH` to `msedge.exe`.
