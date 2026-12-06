# Code Language Beautifier

A small extension for Microsoft Edge, Google Chrome and Firefox that turns local `.xml`, `.yaml`, `.yml` and `.json` files into a readable view: syntax highlighting, indentation, indent guides, folding, search and one-click copying of formatted text.

It runs only on local XML, YAML and JSON files and makes no network requests. Its one permission, `storage`, keeps its settings and your searches in your browser. The contents of files you open are never stored.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshot-dark.png">
  <img alt="A UBL e-invoice shown by the extension" src="docs/screenshot-light.png">
</picture>

## Features

- **Readable at a glance:** tags, attributes, values, namespaces, entities, comments and CDATA each get their own colour. Long opening tags put one attribute per line. Light and dark mode follow the browser, or the theme chosen on the settings page.
- **Line numbers:** every line is numbered like the formatted text that Copy gives, so line 120 here is line 120 in your editor after pasting. Folded parts leave a gap, as in an editor, and the numbers are never selected along with the code.
- **Folding:** fold any element, everything inside it (Alt+click), or the whole file to a depth (the buttons 1 to 5 unfold that many levels from the top). Large files open partly folded and draw folded parts only when you open them. In a long list of entries, such as thousands of products, the lines far down get their text as they come near the screen or while the browser is idle, so the file shows sooner. The browser only lays out and paints the lines near the screen, so scrolling and hovering stay smooth with tens of thousands of elements, and **Expand all** answers at once and draws what is far off screen in the background.
- **Search (Ctrl+F):** searches each line as it is shown, so `<p>` finds `p` elements, `</p>` their closing tags and `&amp;` an escaped ampersand. It also finds matches inside folded parts, which the browser's own search can't see. Each match is unfolded, highlighted and scrolled into view. Switches next to the box match case (`Aa`), whole words (`ab`) or a regular expression (`.*`). When a search with `*` finds nothing, because `*` is meant as any text like in file names, a hint offers the search that does, such as `Invoice.*2026` for `Invoice*2026`.
- **Search marks:** a strip next to the scrollbar marks where the matches are in the file, with the current one stronger. A click on a mark goes to its match. Matches inside a folded part are marked at its line.
- **Search history:** searches run with Enter are kept for each file. The empty search box offers them again, newest first, with recent searches from other files below. Each one runs with the switches it had, and the **×** next to it removes it.
- **Go to a path:** paste a path into the search box, such as `/Invoice/cac:InvoiceLine[3]/cbc:ID` from Copy XPath, or a location from a validator report like the KoSIT validator's `/*:Invoice[namespace-uri()='…'][1]/*:InvoiceLine[namespace-uri()='…'][3]`. The view unfolds the way there and selects the element.
- **Queries:** the search box also takes any XPath, such as `//cac:InvoiceLine[cbc:ID='2']` or `//*[@currencyID!='EUR']`, and in YAML JSONPath filters like `$..containers[?(@.name == 'web')]`. The names of every entry found are highlighted, and Enter steps through them.
- **Orientation:** hovering a line highlights its element's opening and closing tag and its indent guide. An element on one line keeps its parent lit, so moving across mixed content doesn't flicker. The bar at the bottom shows the path, such as `Invoice / cac:InvoiceLine[3] / cbc:ID`. Deep inside a long element, the opening tags of the elements around you stay pinned under the toolbar.
- **Namespace hints:** resting the pointer on a prefix such as `cbc:` shows the namespace it stands for at that place, such as `xmlns:cbc="urn:oasis:…:CommonBasicComponents-2"`, or that the prefix is not declared.
- **Long values and attachments:** values longer than 2,000 characters, such as a PDF embedded as base64 in an e-invoice, show their start and a badge like `… 1.4 MB more` that shows the rest when clicked. Embedded files (elements with a `mimeCode` or `filename` attribute) get **Open** and **Save** buttons. Copy always copies the whole value.
- **Copying:** copy the whole file or one element as formatted XML, the selected element's XPath, or its text as plain text, with `&amp;` read as `&`. In YAML and JSON, Copy text gives a value without quotes or escapes, and a block scalar as it reads. **Copy as JSON** in YAML files and **Copy as YAML** in JSON files convert the whole file from the toolbar, or the selected entry from the status bar.
- **YAML:** `.yaml` and `.yml` files get the same view. Keys, strings, numbers, keywords, anchors, tags and comments each get their own colour, and every map and list folds. Paths look like `$.spec.containers[0].image`, for Copy path, for going to a pasted path and for queries. Copy indents every level by the copy indentation and keeps comments, anchors, tags and quotes as written, so the copied text reads back the same. A file with several documents shows each one under its `---`, so it folds on its own. A broken file shows everything that could be read, under a banner with the first error.
- **JSON:** `.json` files get the same view too, with every object and array folding to `"key": { … }`. Numbers and strings stay exactly as written, so `1.50`, `9007199254740993` and escapes in strings are not changed by Copy. Paths, queries and filters work as in YAML, such as `$[?(@.status == 'open')].id`. A broken file shows what was read up to the error, which is marked, under a banner with its line and column. The browser's own JSON viewer is replaced.
- **Broken files:** a banner shows the browser's error with line and column, and the view marks where the browser stopped reading.
- **Faithful formatting:** content inside `xml:space="preserve"` (for example `<w:t>` in Word files) is kept exactly as it is. Copy output parses back to the same XML.
- **Smooth:** the Formatted / Source switch slides and the page cross-fades, unfolded parts fade in, search and every other jump scroll smoothly and light up the line once they arrive, and the toolbar casts a soft shadow once the page scrolls under it. Hover tints appear at once and fade out, so nothing lags behind the pointer.
- **In your language:** the view and the settings page are in English and German. They follow the browser's language, or the language chosen on the settings page. Counts and sizes are written the way the language writes numbers, such as `24.308 Elemente` in German.
- **Accessible:** everything works with the keyboard and has a visible focus ring, including moving through the tree, folding and selecting, text meets WCAG AA contrast in both modes, and Windows high contrast is respected. With reduced motion turned on in the system, every change happens at once.

## Install

The extension is written in TypeScript, so it is built once before the browser can load it. You need [bun](https://bun.sh) 1.3 or later.

1. Build it:

   ```
   bun install
   bun run build
   ```

   This creates the `dist` folder, which is the extension the browser loads.

2. Open `edge://extensions` in Edge or `chrome://extensions` in Chrome, and turn on **Developer mode**.
3. Click **Load unpacked** and choose the `dist` folder.
4. Click **Details** on the new extension and turn on **Allow access to file URLs**. Without it, the browser doesn't run extensions on local files.
5. Open any `.xml`, `.yaml`, `.yml` or `.json` file in the browser, by dragging it into a tab or with Ctrl+O.

After changing the code, run `bun run build` again and click **Reload** on the extensions page. The browser may show a banner about developer-mode extensions. That's expected for extensions you load yourself.

### Firefox

Firefox only keeps extensions that Mozilla has signed. Newer versions also ask before an extension may read local files, as Chromium does: allow **Access local files on your computer** when Firefox asks, or turn it on later on the extension's **Permissions** tab in `about:addons`. Without it, Firefox shows the files as before.

- **To try it:** open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on…** and choose `dist/manifest.json`. Firefox removes it again when it closes.
- **To keep it:** sign `release/code-language-beautifier-<version>.zip` (from `bun run package`) as an unlisted add-on on [addons.mozilla.org](https://addons.mozilla.org/developers/). Signing is free, the add-on is not listed publicly, and you get an `.xpi` file that installs for good. Firefox Developer Edition and Nightly can also install the zip unsigned once `xpinstall.signatures.required` is `false` in `about:config`.
- **For JSON files:** set `devtools.jsonview.enabled` to `false` in `about:config`. Firefox shows JSON in its own viewer and runs no extensions there. With it off, Firefox shows the plain text and the extension takes over.

## Browser support

| Browser | Support |
| --- | --- |
| Microsoft Edge, Google Chrome | Yes, version 123 or later. Both are tested. |
| Firefox | Yes, version 140 or later, and tested. JSON files need Firefox's own JSON viewer turned off (see [Firefox](#firefox)). Without scroll timelines the toolbar casts no shadow, and before version 144 Formatted and Source switch without a cross-fade. |
| Brave, Vivaldi, Opera and other Chromium browsers | Should work the same way (same extension format, same XML viewer, same file access switch), but they are not tested |
| Zen, LibreWolf and other Firefox browsers | Should work as in Firefox, but they are not tested |
| Safari | No. Safari extensions need an app wrapper built in Xcode and can't run on local files. |

## Using it

| Action | What it does |
| --- | --- |
| Hover a line | Highlights the element it belongs to and shows its path in the bottom bar |
| Hover a prefix such as `cbc:` | Shows the namespace it stands for |
| Click an opening or closing tag | Selects the element. Click again or press Esc to deselect. |
| Arrow before a tag, or the `…` badge | Folds or unfolds. **Alt+click** does the same for everything inside. |
| **Tab** into the tree, then the arrow keys | **Up** and **Down** select the entry above or below. **Right** unfolds, or goes to the first child. **Left** folds, or goes to the parent. **Home** and **End** go to the first and last entry. **Enter** folds or unfolds, **Alt+Enter** everything inside too. A click in the tree lets the keys start from there. |
| A pinned opening tag under the toolbar | Goes to that element and selects it |
| A badge like `… 3,980 more characters` | Shows the rest of a long value |
| Open, Save next to an embedded file | Opens it in a new tab (PDFs, images and text) or saves it under its `filename` |
| Collapse all, 1 to 5, Expand all | Folds everything, unfolds that many levels from the top, or unfolds everything (the arrows and numbers in the toolbar) |
| Search box or **Ctrl+F** | Searches tags, attributes and text when you press **Enter**, not while you type. Then **Enter** and **Shift+Enter** (or F3) go to the next and previous match, **Esc** clears the search and keeps the selection. |
| Click into the empty search box, or **Down** in it | Lists earlier searches of this file, then **Recent in other files**. **Up** and **Down** mark one, **Enter** or a click runs it, **Shift+Delete** or **×** removes it, and **Clear history of this file** removes the file's own. Typing in the box filters the list on **Down**. |
| A mark next to the scrollbar | Goes to that match. Hover it to see the match's line number. |
| `Aa`, `ab`, `.*` in the search box, or **Alt+C**, **Alt+W**, **Alt+R** | Match case, match whole words, or read the search as a regular expression (JavaScript syntax). With regular expressions on, text starting with `/` is searched, not gone to as a path. |
| A path starting with `/` in the search box | Goes to that element and selects it with **Enter**. Any XPath 1.0 works, with names as written in the file, so `/Invoice` finds the root of a UBL invoice without a namespace mapping. Validator paths with `*:Name[namespace-uri()='…']` or `Q{uri}Name` work too. |
| A query that finds several elements, such as `//cac:InvoiceLine` | **Enter** selects the first one, the counter shows how many, such as "1 of 12", and their names are highlighted. **Enter** and **Shift+Enter** select the next and previous one. |
| A path starting with `$` in the search box (YAML) | The same for YAML, with keys after `.` or in brackets and list positions from 0, such as `$.jobs.test.steps[2]` or `$.metadata.labels['app.kubernetes.io/name']`. `*` selects every entry, `..` searches at any depth, `[-1]` is the last item, and a filter such as `[?(@.replicas > 1)]` compares a value with a string, a number, `true`, `false` or `null`, or `[?(@.ports)]` asks that a key is there. |
| Path in the bottom bar | Click a name to jump to that element |
| Formatted / Source | Switches between the formatted view and the unformatted file |
| Wrap (the button left of Copy) | Switches line wrapping on or off |
| Copy | Copies the whole file, formatted (in Source view: as the browser read it) |
| Copy element (Copy entry in YAML) | Copies the selected element, formatted |
| Copy text | Copies the selected element's text without tags, with references such as `&amp;` resolved. In YAML and JSON it copies the value without quotes or escapes. It is off for entries that hold others. |
| Copy as JSON (YAML), Copy as YAML (JSON) | Copies the whole file in the other language from the toolbar, or the selected entry from the status bar. Comments are left out and aliases filled in. A YAML file with several documents becomes a JSON list of them. Large integers stay exact. It is off in a file with an error. |
| Copy XPath (Copy path in YAML) | Copies the selected element's path, for example `/Invoice/cac:InvoiceLine[3]/cbc:ID` or `$.spec.containers[0].image` |

Every icon button shows its name when you hover it.

XPaths use the names as they appear in the file, with their prefixes. Elements in a default namespace (no prefix) need a namespace mapping in most XPath tools.

## Privacy

- **Permissions:** `storage`, for the settings page and the search history. It lets the extension keep its settings with `chrome.storage.local`, on this device only, and the browser shows no warning for it when you install. Before the settings page the extension needed no permission at all. That was the trade-off: the settings could have been build-time constants only, but changing them then means rebuilding. The manifest only lets the script run on pages whose address matches `file:///*.xml`, `file:///*.yaml`, `file:///*.yml` or `file:///*.json`, so it can't see websites, other tabs or your history.
- **Search history:** searches you run with Enter are stored with the same storage, with their switches and the address of the file, such as `file:///C:/Invoices/RE-118734.xml`, so they are offered again. A search can contain something private, such as an IBAN you looked for. Each file keeps its newest 20 searches (5 to 100 on the settings page), at most 200 files are kept, searches longer than 500 characters are never kept and nothing is kept in private windows. Remove single searches with **×** in the list, or every search with **Clear history** on the settings page, or turn **Remember searches** off there.
- **Code:** one content script and the settings page. The script reads the file the browser has already loaded in the tab and draws the view. It reads the settings, makes no network requests, never stores the contents of your files and sends no messages. Besides the page it only uses the clipboard, when you click a Copy button, and the browser's downloads or a new tab, when you click Save or Open on an embedded file.
- **Updates:** an extension loaded this way never updates by itself.

The built `dist/content.js` and `dist/options.js` are not minified, so you can read exactly what runs.

## Customising

- **Settings page:** right-click the extension's icon and choose **Options**, or open **Details** on the extensions page and then **Extension options**. Its settings come in four groups:
  - **Appearance:** the language (the browser's, English or Deutsch), the theme (System, Light or Dark), whether long lines wrap when a file opens, and how many opening tags stay pinned under the toolbar (Off, 3, 5 or 8).
  - **Opening files:** how far files unfold when they open (as much as fits in about 3,000 lines, levels 1 to 3, or everything), and from how many characters values are shortened.
  - **Copy:** the copy indentation (2 spaces, 4 spaces or a tab).
  - **Search:** whether searches are remembered and how many per file. It also shows how many searches are stored and clears them.

  The page itself takes a new language and theme at once. Files you open or reload afterwards use the settings.
- **More XML file types** (`.xsd`, `.xslt`, `.config`, `.csproj`, …): add the extension to `extensions` of `XML` in `src/xml/xml-document.ts`, and `"file:///*.xsd"` and `"file:///*.XSD"` to `"matches"` in `src/manifest.json`. Files the browser shows as plain text (like `.config`) work too, and their error banner also quotes the broken line.
- **Translations:** every text of the view and the settings page is in `messages/en.json`, with its German translation in `messages/de.json`. [Paraglide JS](https://inlang.com/m/gerre34r/library-inlang-paraglideJs) compiles them into typed functions in `src/paraglide/`, with plural rules and number formats for each language. To add a language, add its code to `locales` in `project.inlang/settings.json`, translate `messages/en.json` into a file of the same name, add `src/_locales/<code>/messages.json` for the description in the browser's list of extensions, and run `bun run i18n`. The settings page lists it by its own name.
- **More languages:** [docs/adding-a-language.md](docs/adding-a-language.md) describes what a new language needs, with YAML as the example.
- **Behaviour:** `src/settings.ts` holds the defaults of the settings page and the settings it doesn't show: how long text may be before it moves to its own line, when attributes go one per line, and how many lines **Auto** unfolds.
- **Colours, spacing and fonts:** the design tokens in `src/styles/tokens.css`. Colours are defined once for light and dark mode with `light-dark()`. The indent width is `--indent`, and `--duration` and its siblings set how long animations take.

Rebuild and reload the extension after a change.

## Limitations

- The view is built from what the browser parsed, not from the raw bytes. So Source view and Copy show the file as the browser read it: `<a></a>` may come back as `<a/>` and character references like `&#169;` become the character. The XML content is the same.
- A `<!DOCTYPE …>` line is usually not shown, because the browser's own viewer drops it before the extension runs. Its entities and default attributes are still applied.
- In Edge and Chrome, empty files and files with an error before the first element are left to the browser's own error page. It runs no extension scripts on them. Firefox shows them with the error.
- In Edge, files that start with an XSLT stylesheet instruction (`<?xml-stylesheet type="text/xsl" href="…"?>`) show a **blank page**. Edge stops building the page at that line and refuses to load a local `.xsl` file, and it runs no extension scripts there either. Remove that line to view the file. Chrome removed XSLT in version 158, so there the extension shows these files normally. Firefox applies the stylesheet and shows its result, or its own error page if the stylesheet can't be loaded. A CSS stylesheet instruction (`type="text/css"`) is fine in all of them.
- In Firefox, a file that is not well-formed is read a second time to find its error, and only the part before the error is shown. Where Chromium keeps an element whose prefix is not declared, Firefox stops before it.
- Line numbers count the lines of the formatted view, not of the file. For most XML files the browser doesn't give extensions the original text, only what it parsed, so the file's own line numbers can't be known exactly.
- After **Expand all** on a very large file, parts far off screen are drawn in the background for a second or two. Until then, selecting everything with Ctrl+A and copying it misses those parts. The Copy button always copies the whole file.
- YAML Copy changes indentation to the copy indentation. A comment in the middle of a line, such as between `-` and the map after it, moves to the end of that line. The values stay the same.
- On Linux, the browser downloads `.yaml` and `.yml` files instead of showing them, because most distributions register them as `application/yaml`, a type the browser doesn't show. An extension can't change that. Registering them as plain text for your user, as the CI workflow does, makes the browser show them: put the `mime-info` file from the **Show YAML files as text** step in `.github/workflows/ci.yml` into `~/.local/share/mime/packages/` and run `update-mime-database ~/.local/share/mime`. Firefox reads `~/.mime.types` first, so for Firefox add the line `text/plain yaml yml` there. macOS is not tested.
- In a YAML file with several documents, a path such as `$.spec` is looked up in each document and finds the entry in each one that has it.
- JSON with comments or trailing commas (JSONC, as in VS Code settings) is not valid JSON, so it shows the first comment or comma as the error.
- XPath queries are XPath 1.0, the version browsers have. XPath 2.0 functions such as `matches()` are not available. JSONPath filters hold one comparison, without `&&` or `||`.

## Development

```
src/
  main.ts                 entry point of the content script
  languages.ts            the languages, picked by the file extension
  settings.ts             tunable numbers
  stored-settings.ts      what the settings page stored, checked and merged with the defaults
  search-history.ts       the searches of each file, kept in storage
  chrome.d.ts             the parts of the extension API used, typed
  options/                the settings page: options.html and options.ts
  i18n.ts                 the language of the page: the chosen one, or the browser's
  paraglide/              the compiled messages (generated by `bun run i18n`, committed)
  _locales/               the description of the extension in each language
  manifest.json           the extension manifest (the version comes from package.json)
  language/               what every language shares, no drawing
    language.ts           a language, the file it opened, parse errors and statistics
    syntax.ts             the interface that tells the view how a language's lines look
    token-sink.ts         where lines are written to, and the sink that joins them into text
    formatter.ts          formatted text for the Copy buttons, and the line numbers
    find.ts               which lines match a search
    outline-node.ts       the lines and entries of an outline, as YAML builds it
    json-path.ts          paths of outline entries, and JSONPath with wildcards and filters
  xml/                    XML
    xml-document.ts       the parsed file, its statistics and its source text
    page-reader.ts        reads the XML the browser parsed (one reader per kind of page)
    parse-error.ts        the browser's parse error, with line and column
    xml-syntax.ts         the syntax of XML, and its XPaths and queries
    xml-writer.ts         writes tags, comments, CDATA and the like as tokens
    nodes.ts              node type checks, a visitor and tree walking
    escape.ts             escaping of text and attribute values
    layout.ts             whether an element goes on one line or several
    whitespace.ts         xml:space handling and indentation of text
    xpath.ts              XPath of an element, and the element a validator's path points to
    xpath-query.ts        evaluates XPath queries with names as written in the file
  yaml/                   YAML
    yaml-file.ts          reads the file, with the first error
    yaml-outline.ts       turns the parser's syntax tree into lines
    yaml-syntax.ts        the syntax of YAML
  json/                   JSON
    json-file.ts          reads the file, with the first error
    json-outline.ts       reads JSON into an outline, keeping how values are written
    json-syntax.ts        the syntax of JSON
  view/                   the page
    viewer.ts             puts the page together and handles the keyboard
    tree/                 the foldable tree: blocks, drawing, hover, selection, long values, attachments, pinned tags, hints
    components/           toolbar, search box with its history list and marks, Source view, status bar, error banner, copy button
    observable.ts         a value that tells listeners when it changes
    icons.ts              inline SVG icons
    classes.ts            CSS class names used by the stylesheets
    dom.ts                small helpers
  styles/                 tokens.css first, then one file per part of the page
  icons/                  extension icons, rendered from assets/icon.svg
messages/                 the texts of the view and the settings page, one file per language
project.inlang/           the languages, for Paraglide JS
scripts/                  build, packaging, messages, icons and sample generator (run with bun)
tests/
  unit/                   unit tests (bun test)
  e2e.ts                  end-to-end test in a real browser
  profile.ts              how fast a large file opens, scrolls and hovers
  browser.ts              starts the browser with the extension, for both
samples/                  XML and YAML files for trying it out (see below)
```

The view only knows a language through its `Syntax`. Each line is written as tokens into a sink, which the tree draws and Copy joins into text, so both always agree. [docs/adding-a-language.md](docs/adding-a-language.md) explains how a new language plugs in.

Classes are used where something holds state or configuration together with behaviour (`TreeView`, `SearchBox`, `LayoutPolicy`, `Formatter`, the blocks of the tree). Stateless rules such as escaping and XPath are plain functions grouped by module.

| Command | What it does |
| --- | --- |
| `bun run build` | Builds `dist/` |
| `bun run watch` | Rebuilds on every change, and compiles the messages again when they change |
| `bun run i18n` | Compiles `messages/` into `src/paraglide/`. The build does it first, and CI checks that the committed output is up to date |
| `bun run typecheck` | Checks types (strict mode) of the extension, the scripts and the tests |
| `bun run lint` | Type check, ESLint (including deprecated APIs and TSDoc on every function) and formatting check |
| `bun run format` | Formats the code with Prettier and fixes what ESLint can |
| `bun run test:unit` | Runs the unit tests |
| `bun run test:e2e` | Builds, then runs the end-to-end test |
| `bun run test` | Both |
| `bun run profile` | Builds, then measures how long `large-catalog.xml` (or the sample or file named after `--`) takes to open, and how long a scroll step and a mouse move take, as it opens and after Expand all |
| `bun run package` | Builds and packs `dist/` into `release/code-language-beautifier-<version>.zip`, one file for the Chrome Web Store, Edge Add-ons and addons.mozilla.org |
| `bun run icons` | Renders the extension icons from `assets/icon.svg`, and the 16 pixel one from `assets/icon-small.svg` |
| `bun run samples` | Re-creates the generated samples |

### Commits and CI

`bun install` sets up a pre-commit hook. It formats the staged files with Prettier, then stops the commit if ESLint reports anything or the types don't check.

`.github/workflows/ci.yml` runs lint, the unit tests and the build on GitHub for every pull request and every push to `main`, and then the end-to-end test in the Google Chrome and the Firefox that GitHub's Ubuntu runners come with, side by side. If it fails, the screenshots are attached to the run. Changes that only touch documentation (Markdown files, `LICENSE`, `docs/`) don't start it, and neither do tags, so a release doesn't test the same commit again. **Run workflow** on the Actions tab starts it by hand. In a private repository the runs use the account's monthly Actions minutes. One run takes about four to five minutes and uses about six, as the two browsers run on runners of their own, and a newer push to the same branch cancels the run still going.

### Tests

`bun run test:unit` tests the XML rules (escaping, whitespace, layout, formatting and line numbers, search, XPath and paths, parse errors) on [happy-dom](https://github.com/capricorn86/happy-dom), the YAML ones (Copy reads back the same values at two and four spaces, line numbers, paths and JSONPath filters, search, errors) and the JSON ones (the same, plus values kept as written and errors that keep what was read). Its XML parser can't read CDATA, doctypes or processing instructions, so those are covered by the end-to-end test.

`bun run test:e2e` starts Edge in the background with the built extension and checks every sample: no script errors, correct element counts, error banners for broken files, folding, Source view, Wrap, selection, hovering, search (including matches in folded parts, tags, the caret keys in the search box and the marks next to the scrollbar), Copy XPath and going back to its path, Copy text, Copy as JSON and YAML, queries that find several entries, long values and attachments, pinned opening tags, namespace hints, line numbers that match the copied text, and that Copy and Copy element give back the same XML or the same YAML values. Last, it changes every setting on the settings page and checks that a file opened afterwards uses them, the language included, and that a reset brings the defaults back. The browser runs in English, so the texts it compares are English. Screenshots in light and dark mode and the copied text of each sample are written to `tests/out`.

The end-to-end test runs on Node.js 22.18 or later, because bun can't yet drive the browser over a pipe on Windows. It needs Edge, Chrome or Firefox. Pass options after `--`:

- `bun run test:e2e -- soap` tests only files whose name contains "soap"
- `bun run test:e2e -- --browser chrome` tests in Chrome
- `bun run test:e2e -- --browser firefox` tests in Firefox. Firefox can't switch between light and dark or turn motion on over WebDriver BiDi, so it sets the colour scheme as the Theme setting does, and skips the one check with motion on. Newer Firefox versions don't let the test open the settings page, so there the settings and search history checks are skipped. They run in Edge, Chrome and older Firefox versions.
- Set `BROWSER_PATH` if the browser is not installed in the default location.

## Samples

| File | What it shows |
| --- | --- |
| `einvoice-ubl-simple.xml` | A short UBL 2.1 e-invoice (Peppol BIS Billing 3.0): parties, payment, VAT, two lines |
| `einvoice-xrechnung-ubl-large.xml` | A 150-line XRechnung 3.0 invoice: three VAT categories, allowances and charges, deposit, Skonto terms, an embedded CSV attachment and a PDF copy (a long value with Open and Save) |
| `zugferd-en16931.xml` | A ZUGFeRD 2.5 / Factur-X invoice in the EN 16931 profile (CII syntax): 7 % and 19 % VAT, price discount, allowances and a freight charge, SEPA transfer, a delivery note attached as CSV |
| `zugferd-extended.xml` | A ZUGFeRD 2.5 / Factur-X collective invoice in the EXTENDED profile: GROUP and DETAIL lines, a return, delivery notes per line, an invoicee, Incoterms, a logistics charge, an advance payment and Skonto |
| `sample.xml` | Small order export written on one line: indentation, a stylesheet instruction, CDATA, entities |
| `soap-envelope.xml` | SOAP 1.2 with WS-Security: many prefixes, a redefined and undeclared default namespace, long tags |
| `atom-feed.xml` | Atom feed with embedded XHTML (the browser skips its own viewer for this), escaped HTML, mixed content |
| `maven-pom.xml` | Deep build file with comments, `${…}` placeholders and many same-named siblings |
| `invoice-schema.xml` | XML Schema with nested types, multi-line documentation and regex patterns |
| `xslt-stylesheet.xml` | An XSLT stylesheet as data: XPath with `&lt;` and `&amp;`, `{…}` attribute templates |
| `word-document.xml` | WordprocessingML (the XML inside a .docx): many namespaces, `xml:space="preserve"`, math, a table |
| `doctype-entities.xml` | Internal DTD: entities and default attribute values, character references |
| `unicode-and-whitespace.xml` | Non-ASCII names, right-to-left text, emoji, tabs and newlines in attributes, preserved whitespace |
| `encoding-latin1.xml`, `encoding-utf16-bom.xml` | Files that are not UTF-8 |
| `svg-drawing.xml` | An SVG image saved as .xml |
| `deep-nesting.xml` | 40 levels: indent guides, the 1 to 5 buttons, Alt+click |
| `large-catalog.xml` | About 24,000 elements: opens partly folded |
| `broken*.xml` | One error each: tag mismatch, bare `&`, cut-off file, unbound prefix, duplicate attribute, two root elements |
| `limitation-*.xml` | The cases from Limitations where the browser doesn't let the extension run |
| `kubernetes-app.yaml` | Four Kubernetes manifests in one file: several documents, anchors and aliases, a block scalar, lists of maps |
| `github-workflow.yml` | A GitHub Actions workflow: `${{ … }}` expressions, flow lists, literal and folded block scalars |
| `yaml-features.yaml` | Most of what YAML can say: every kind of scalar, tags, merge keys, block scalar indicators, complex keys, a long value |
| `broken-yaml-indentation.yaml` | A key indented one space too little |
| `package-manifest.json` | A package manifest: scripts, dependencies, an empty array |
| `api-response.json` | An array of orders at the top, for queries such as `$[?(@.status == 'open')]` |
| `json-features.json` | Escapes, numbers written in every way JSON allows, empty and nested objects and arrays, unusual keys, a long string |
| `broken-json-trailing-comma.json` | A comma after the last item of an array |

`bun run samples` re-creates the generated ones (encodings, deep nesting, the large catalogue, the large e-invoice and the empty file). Their random content comes from a fixed seed, so the files only change when the generator does.

## Credits

Icons are from [Lucide](https://lucide.dev) (ISC license).

## License

[MIT](LICENSE)
