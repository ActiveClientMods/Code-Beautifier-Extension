<div align="center">

<img src="src/icons/128.png" width="96" height="96" alt="">

# Code Language Beautifier

**Local XML, YAML and JSON files, readable in the browser: highlighted, indented, foldable and searchable.**

[![Microsoft Edge 123+](https://img.shields.io/badge/Edge-123%2B-0078D7?logo=microsoftedge&logoColor=white)](docs/install.md#edge-and-chrome)
[![Google Chrome 123+](https://img.shields.io/badge/Chrome-123%2B-4285F4?logo=googlechrome&logoColor=white)](docs/install.md#edge-and-chrome)
[![Firefox 140+](https://img.shields.io/badge/Firefox-140%2B-FF7139?logo=firefoxbrowser&logoColor=white)](docs/install.md#firefox)
[![Manifest V3](https://img.shields.io/badge/Manifest-V3-6E7781)](src/manifest.json)
[![No network access](https://img.shields.io/badge/network-none-2DA44E)](docs/privacy.md)
[![English and German](https://img.shields.io/badge/UI-English%20%C2%B7%20Deutsch-6E7781)](docs/usage.md#settings)
[![MIT license](https://img.shields.io/badge/license-MIT-2DA44E)](LICENSE)

[Install](docs/install.md) · [Using it](docs/usage.md) · [XML](docs/xml.md) · [YAML](docs/yaml.md) · [JSON](docs/json.md) · [Privacy](docs/privacy.md) · [Logging](docs/logging.md) · [Development](docs/development.md)

</div>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/xml-dark.png">
  <img alt="An XRechnung e-invoice in the extension, with an invoice line selected by an XPath query" src="docs/images/xml-light.png">
</picture>

Open an `.xml`, `.yaml`, `.yml` or `.json` file from your disk and the extension replaces the browser's plain view with one that reads like a code editor. API responses get the same view with a click on the extension's button. Several files can share one page of tabs, and two of them can be compared like a diff. It runs in Edge, Chrome and Firefox, and never touches the network.

## Highlights

- <img src="docs/images/icons/palette.svg" width="18" height="18" align="absmiddle" alt=""> **Highlighting and indent guides** in light and dark mode, with line numbers that match the copied text
- <img src="docs/images/icons/app-window.svg" width="18" height="18" align="absmiddle" alt=""> **Tabs:** move files onto one page as they open, pin, rename and group them, and find them again after a restart, with a stored copy if the file moved or changed
- <img src="docs/images/icons/globe.svg" width="18" height="18" align="absmiddle" alt=""> **API responses:** format JSON, XML and YAML from a web server with a click, or always on websites you allow, with every number as it was sent and without a second request
- <img src="docs/images/icons/git-compare-arrows.svg" width="18" height="18" align="absmiddle" alt=""> **Compare:** see how two open files, or two responses of an API, differ, side by side or inline, with the changed words marked and F7 to go from change to change
- <img src="docs/images/icons/list-tree.svg" width="18" height="18" align="absmiddle" alt=""> **Folding** of any entry, everything inside it, or the whole file to a depth, smooth even with tens of thousands of entries
- <img src="docs/images/icons/search.svg" width="18" height="18" align="absmiddle" alt=""> **Search** that also finds matches in folded parts, with marks next to the scrollbar and a history per file
- <img src="docs/images/icons/route.svg" width="18" height="18" align="absmiddle" alt=""> **Paths and queries:** paste an XPath or JSONPath to go there, or a query such as `//cac:InvoiceLine` to step through what it finds
- <img src="docs/images/icons/receipt-text.svg" width="18" height="18" align="absmiddle" alt=""> **E-invoices:** see which EN 16931 field a tag is, such as `BT-1 Invoice number`, search for a field by its number, and see which sums don't add up (not a full validation). Tabs also opens the invoice in a ZUGFeRD or Factur-X PDF
- <img src="docs/images/icons/copy.svg" width="18" height="18" align="absmiddle" alt=""> **Copy** the file, an entry, its path or its plain text, and **Copy as JSON** or **Copy as YAML**
- <img src="docs/images/icons/paperclip.svg" width="18" height="18" align="absmiddle" alt=""> **Long values and attachments:** embedded base64 files, as in e-invoices, are shortened or hidden behind a badge, and get **Open** and **Save**
- <img src="docs/images/icons/file-exclamation-point.svg" width="18" height="18" align="absmiddle" alt=""> **Broken files** show what could be read, with the error's line and column
- <img src="docs/images/icons/languages.svg" width="18" height="18" align="absmiddle" alt=""> **English and German,** following the browser or the language chosen on the settings page
- <img src="docs/images/icons/keyboard.svg" width="18" height="18" align="absmiddle" alt=""> **Accessible:** works with the keyboard, meets WCAG AA contrast, respects high contrast and reduced motion
- <img src="docs/images/icons/scroll-text.svg" width="18" height="18" align="absmiddle" alt=""> **Log:** levels from errors only to every click and step, with timings, kept on this device and downloaded as a file when something goes wrong

## Three languages, one view

<table>
  <tr>
    <th width="33%"><a href="docs/xml.md">XML</a></th>
    <th width="33%"><a href="docs/yaml.md">YAML</a></th>
    <th width="33%"><a href="docs/json.md">JSON</a></th>
  </tr>
  <tr>
    <td>
      <a href="docs/xml.md"><picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/images/xml-dark.png">
        <img alt="XML in the extension" src="docs/images/xml-light.png">
      </picture></a>
    </td>
    <td>
      <a href="docs/yaml.md"><picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/images/yaml-dark.png">
        <img alt="YAML in the extension" src="docs/images/yaml-light.png">
      </picture></a>
    </td>
    <td>
      <a href="docs/json.md"><picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/images/json-dark.png">
        <img alt="JSON in the extension" src="docs/images/json-light.png">
      </picture></a>
    </td>
  </tr>
  <tr>
    <td>Namespace hints, XPath with validator paths, embedded attachments, <code>xml:space</code> kept as written</td>
    <td>Several documents per file, anchors and comments kept by Copy, JSONPath filters, Copy as JSON</td>
    <td>Numbers and strings kept exactly as written, JSONPath filters, Copy as YAML, replaces the built-in viewer</td>
  </tr>
</table>

## Tabs and comparisons

<table>
  <tr>
    <th width="50%"><a href="docs/usage.md#tabs">Tabs</a></th>
    <th width="50%"><a href="docs/usage.md#comparing-files">Compare</a></th>
  </tr>
  <tr>
    <td>
      <a href="docs/usage.md#tabs"><picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/images/tabs-dark.png">
        <img alt="Several files in tabs, with a group of e-invoices and the embedded PDF of one hidden behind its badge" src="docs/images/tabs-light.png">
      </picture></a>
    </td>
    <td>
      <a href="docs/usage.md#comparing-files"><picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/images/compare-dark.png">
        <img alt="An e-invoice compared with its corrected copy, side by side with the changed words marked" src="docs/images/compare-light.png">
      </picture></a>
    </td>
  </tr>
  <tr>
    <td>Several files on one page, pinned, renamed and grouped, and back after a restart. Long values such as the PDF in a ZUGFeRD invoice can hide behind a badge.</td>
    <td>Two open files side by side or inline, with the changed words marked, unchanged lines hidden and F7 to go from change to change.</td>
  </tr>
</table>

Click the extension's button in the browser's toolbar to open the tabs, or **Open in tabs** in the toolbar of a file or response. A setting sends every local file there as it opens. **Compare with…** in a tab's menu compares it with another file.

## Quick start

You need [bun](https://bun.sh) 1.3 or later.

```sh
bun install
bun run build
```

1. Open `edge://extensions` or `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and choose the `dist` folder.
3. Open **Details** and turn on **Allow access to file URLs**.
4. Drag any `.xml`, `.yaml`, `.yml` or `.json` file into a tab.
5. Click the extension's button in the toolbar to open several files in tabs. At first it may sit in the extensions menu behind the puzzle piece, where you can pin it.

Firefox works too, from the `dist-firefox` folder the same build makes. [Install](docs/install.md) explains how to load it there, how to keep it with a signed package, and what to check when a file still looks plain.

## Settings

Right-click the extension's button and choose **Options** to pick the language, the theme, the accent colour, line wrapping, pinned lines, where local files open, on which websites responses are formatted without a click, how far files unfold, when long values are shortened and whether they start hidden, the copy indentation, what many tabs do, stored copies of the files in tabs, the search history, and how much is logged. The page also downloads and clears the log. The choices are kept in the browser and apply to every file. [Settings](docs/usage.md#settings) shows the page.

## Privacy

The extension only runs on local `.xml`, `.yaml`, `.yml` and `.json` files, on its own page of tabs, on an API response when you click its button there, and on websites you allow in the settings. It makes no network requests and doesn't store the contents of your files, unless you switch on stored copies for tabs. Its permissions show no warning when you install: `storage` keeps the settings, your searches and your tabs on this device, and in Edge and Chrome access to local files lets it move a file to the tabs as soon as its browser tab opens. `activeTab` and `scripting` let it format the response in front when you click its button. Private windows keep no searches at all. The log stays on this device too, names files without their folders unless you choose otherwise, and never holds their contents or what you type. [Privacy](docs/privacy.md) has the details.

## Documentation

| Page | What it covers |
| --- | --- |
| [Install](docs/install.md) | Building, loading it in Edge, Chrome and Firefox, browser support, troubleshooting |
| [Using it](docs/usage.md) | Every feature, mouse and keyboard, tabs, API responses, comparing files, the settings page |
| [XML](docs/xml.md), [YAML](docs/yaml.md), [JSON](docs/json.md) | What each language adds, its paths and queries, limitations and samples |
| [Privacy](docs/privacy.md) | Permissions, the search history, the tabs, stored copies, the log and what the code does |
| [Logging](docs/logging.md) | The log levels, what is logged and never logged, the format, timings, and logging from new code |
| [Development](docs/development.md) | Project layout, commands, customising and translations, CI and tests |
| [Adding a language](docs/adding-a-language.md) | What a new file language needs, with YAML as the example |

## Credits

Icons are from [Lucide](https://lucide.dev) (ISC license). Translations are compiled by [Paraglide JS](https://inlang.com/m/gerre34r/library-inlang-paraglideJs). Which element of an e-invoice holds which field follows the mapping in KoSIT's [XRechnung Visualization](https://github.com/itplr-kosit/xrechnung-visualization) ([Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0)), rewritten as a table with names of our own. YAML is read with [yaml](https://eemeli.org/yaml/) (ISC license), and the log is built on [LogTape](https://logtape.org) (MIT license).

## License

[MIT](LICENSE)
