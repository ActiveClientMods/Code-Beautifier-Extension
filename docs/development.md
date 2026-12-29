# Development

`bun install` installs the tools and sets up the pre-commit hook, and `bun run build` builds `dist/` for Edge and Chrome and `dist-firefox/` for Firefox (see [Install](install.md)). Compiling the messages, the end-to-end test, the profiler and the screenshots also need Node.js 22.18 or later.

## Project layout

```
src/
  manifest.json           the extension manifest (the version comes from package.json)
  content/                the content script, in local files and in the responses the button was clicked on
    content.ts            shows the file or response as a page of its own
    page-source.ts        finds out what the page shows: its language, name and address
  detect/                 the small script that looks for responses on allowed websites
  background/             the background script
    background.ts         the toolbar button, the page of tabs, and the files that move there
    responses.ts          brings the content script to a response
    sites.ts              runs the small script on the websites the user allowed
  options/                the settings page
    options.ts            the page, with one method per group of settings
    controls.ts           the parts it is built from: groups, rows, switches and number fields
    labels.ts             what the choices are called, and the texts about what is stored
    websites.ts           the group for allowed websites, which are permissions of the browser and no setting
  workspace/              the page of tabs: workspace.html and workspace.ts
    state/                the tabs, their groups and the one in front, and every change to them, as pure functions
      workspace.ts        the types, the empty workspace and lookups
      tabs.ts             opening, closing, moving, pinning and renaming tabs
      groups.ts           making, changing and closing groups
      comparisons.ts      opening and changing the tabs that compare two files
      labels.ts           the names tabs show, told apart where files have the same name
      rules.ts            what every change keeps true, such as pinned tabs coming first
    storage/              what the page keeps on this device and reads from disk
      workspace-storage.ts  the stored tabs and groups, checked when they are read
      file-access.ts      reads a file by its address, its handle or as picked, and asks for files
      database.ts         the extension's IndexedDB, with its stores
      handle-store.ts     keeps the handles of files in IndexedDB
      file-copies.ts      the stored copies of files, and what a tab shows compared with its copy
    tab-strip/            the tabs and the chips of their groups at the top
      tab-strip.ts        draws the tabs and follows the pointer and the keys
      tab-elements.ts     the element of a tab and the chip of a group
      rename-field.ts     the field a tab or a group is renamed in
      tab-drags.ts        dragging tabs and groups to another place, and tabs into a group
    compare/              shows how the files of two tabs differ, side by side or inline
      compare-view.ts     the rows of the comparison, drawn in chunks, and going from change to change
      compare-toolbar.ts  the names of the files, the switches and the buttons
      compared-lines.ts   the lines of both files in the text compared, and how they differ
      diff-line.ts        the number and the text of a line, with its colours and changed words
    page/                 puts the tabs and the view of each file together
      workspace-page.ts   keeps the tabs, reads their files and shows the one in front
      tab-panels.ts       what each tab shows, of which only the one in front is on the page
      tab-files.ts        where the file of each tab is read from: its address, its handle or this session
      response-tabs.ts    tabs that show a response as it was, which is never asked for again
      tab-menus.ts        the menus of a tab, a group and the files to compare with
      workspace-menus.ts  opens those menus and gives the tab strip its actions
      page-notice.ts      the short notice at the bottom of the page, such as that a file type can't be opened
      tab-messages.ts     what a tab shows in place of its file: loading, problems and the note over a stored copy
      file-drops.ts       files dropped anywhere on the page
  log/                    the log, built on LogTape: see logging.md
    logging.ts            the logger of each module, how each script starts its log, and its level
    levels.ts             the levels the settings page offers
    entry.ts              what an entry holds, and how a record becomes one
    format.ts             the fixed format of a line and of a downloaded log
    batch.ts              collects entries and stores or sends them together
    log-store.ts          the stored log in its own IndexedDB database, with its limits
    log-file.ts           downloads, counts and clears the log
    interactions.ts       logs clicks, changed fields, keys and drops on a page
    timing.ts             times a step, such as drawing the tree, at Trace
  settings/
    settings.ts           the settings with their choices and defaults, and tunable numbers
    stored-settings.ts    what the settings page stored, checked and merged with the defaults
  shared/                 what the entry points share
    messages.ts           the messages between a file's page, the background script and the page of tabs
    i18n.ts               the language of the page: the chosen one, or the browser's
    chrome.d.ts           the parts of the extension API used, typed
    guards.ts             checks of values read from storage or messages, and the schemas built from them
  formats/                reading and writing files, no drawing
    languages.ts          the languages, picked by the file extension
    core/                 what every language shares
      language.ts         a language, the file it opened, parse errors and statistics
      decode.ts           turns the bytes of a file into text, by its byte order mark or declared encoding
      long-lines.ts       splits a text into its long lines and the runs between them
      syntax.ts           the interface that tells the view how a language's lines look
      token-sink.ts       where lines are written to, and the sinks that join them into text or keep them in lines
      formatter.ts        formatted text for the Copy buttons and comparisons, and the line numbers
      convert.ts          reads JSON keeping large integers exact, and writes data as JSON or YAML
      find.ts             which lines match a search
      outline-node.ts     the lines and entries of an outline, as YAML builds it
      outline-data.ts     the data of an entry of an outline, out of the data of the whole file
      json-path.ts        paths of outline entries, and JSONPath with wildcards and filters
    xml/                  XML
      xml-document.ts     the parsed file, its statistics and its source text
      invoice/            the business terms of UBL and CII e-invoices, which element holds which, and their sums
      page-reader.ts      reads the XML the browser parsed (one reader per kind of page), or parses its text
      parse-error.ts      the browser's parse error, with line and column
      xml-syntax.ts       the syntax of XML, and its XPaths and queries
      xml-writer.ts       writes tags, comments, CDATA and the like as tokens
      nodes.ts            node type checks, a visitor and tree walking
      escape.ts           escaping of text and attribute values
      layout.ts           whether an element goes on one line or several
      whitespace.ts       xml:space handling and indentation of text
      xpath.ts            XPath of an element, and the element a validator's path points to
      xpath-query.ts      evaluates XPath queries with names as written in the file
    yaml/                 YAML
      yaml-file.ts        reads the file, with the first error
      yaml-outline.ts     turns the parser's syntax tree into lines
      yaml-inline.ts      writes the indicators, properties and comments around entries, and flow collections
      yaml-line.ts        one line while it is built, with its words and comments
      yaml-tokens.ts      what the parser's tokens hold: kinds of scalars, keys, comments and block text
      yaml-syntax.ts      the syntax of YAML
    json/                 JSON
      json-file.ts        reads the file, with the first error
      json-outline.ts     reads JSON into an outline, keeping how values are written
      json-syntax.ts      the syntax of JSON
  pdf/                    finds the e-invoice embedded in a PDF, without showing its pages
    pdf-values.ts         reads the values a PDF is written with
    pdf-file.ts           the objects of a PDF and the content of its streams
    embedded-invoice.ts   the embedded files, and which of them is the invoice
  diff/                   comparing files, no drawing
    sequence-diff.ts      the fewest removed and added lines between two files, with a cost limit
    word-diff.ts          the changed words within a changed line
    rows.ts               the rows of a comparison, with unchanged lines hidden around the changes
  view/                   the page
    viewer.ts             puts the view of one file together, handles the keyboard, goes to the background and back
    page.ts               builds the page of a file around its view
    clipboard.ts          copies text, also on plain http, where pages have no clipboard
    tree/                 the foldable tree: blocks, drawing, hover, selection, long values, attachments, pinned tags, hints
    search/               the search box with what it found, its history list, hint and marks, and the stored searches of each file
    components/           toolbar, Source view, status bar, error banner, copy button, menu
    component.ts          a part of the page that owns one element
    observable.ts         a value that tells listeners when it changes
    motion.ts             scrolling to a line and the glow when it arrives, and view transitions
    theme.ts              makes a page light or dark, or lets it follow the system, and gives it its accent colour
    icons.ts              inline SVG icons
    classes.ts            CSS class names used by the stylesheets
    dom.ts                small helpers
  paraglide/              the compiled messages (generated by `bun run i18n`, committed)
  _locales/               the description of the extension in each language
  styles/                 tokens.css first, then one file per part of the page
  icons/                  extension icons, rendered from assets/icon.svg
messages/                 the texts of the view and the settings page, one file per language
project.inlang/           the languages, for Paraglide JS
scripts/                  build, packaging, messages, icons, sample generator and size report (run with bun)
  samples/                each generated sample in its own module, the e-invoice in xrechnung/
  code-size/              the parts of the size report: lines, functions, cohesion of classes, printing
docs/                     these pages, the screenshots in docs/images and the icons of the README in docs/images/icons
tests/
  support/                helpers for the unit tests and the end-to-end test
  unit/                   unit tests (bun test), in the same folders as the code they test
    setup.ts              gives the tests a DOM (happy-dom), loaded before each test file
    support/              helpers the tests share
  e2e/                    end-to-end test in a real browser
    run.ts                starts the browser and runs every check, with Node.js
    report.ts             collects the outcome of each check
    formats.ts            reads each language on its own, to compare with what the view shows
    page.ts, paths.ts     selectors, clicks and the clipboard, and where samples and output are
    sample/               the checks on each sample, one module per part of the view
    suites/               the settings, the search history, Copy text, the page of tabs, the log and the manifest
  tools/
    browser.ts            starts the browser with the extension, for the end-to-end test, the profiler and the screenshots
    profile.ts            how fast a large file opens, scrolls and hovers
    screenshots.ts        the screenshots of the README and the docs
samples/                  XML, YAML and JSON files for trying it out
```

The view only knows a language through its `Syntax`. Each line is written as tokens into a sink, which the tree draws and Copy joins into text, so both always agree. [Adding a language](adding-a-language.md) explains how a new language plugs in.

Classes are used where something holds state or configuration together with behaviour (`TreeView`, `SearchBox`, `LayoutPolicy`, `Formatter`, the blocks of the tree). Stateless rules such as escaping and XPath are plain functions grouped by module.

## Commands

| Command | What it does |
| --- | --- |
| `bun run build` | Builds `dist/` for Edge and Chrome and `dist-firefox/` for Firefox |
| `bun run watch` | Rebuilds on every change, and compiles the messages again when they change |
| `bun run i18n` | Compiles `messages/` into `src/paraglide/`, on Node.js. The output is committed, so the build only bundles it, and CI checks that it is up to date |
| `bun run typecheck` | Checks types (strict mode) of the extension, the scripts and the tests |
| `bun run lint` | Type check, ESLint (including deprecated APIs, and TSDoc on every function and on every field of a named type) and formatting check |
| `bun run format` | Formats the code with Prettier and fixes what ESLint can |
| `bun run test:unit` | Runs the unit tests |
| `bun run test:e2e` | Builds, then runs the end-to-end test |
| `bun run test` | Both |
| `bun run profile` | Builds, then measures how long `large-catalog.xml` (or the sample or file named after `--`) takes to open, and how long a scroll step and a mouse move take, as it opens and after Expand all |
| `bun run package` | Builds and packs `dist/` into `release/code-language-beautifier-<version>.zip` for the Chrome Web Store and Edge Add-ons, and `dist-firefox/` into `release/code-language-beautifier-<version>-firefox.zip` for addons.mozilla.org, with the checksums of both in `release/SHA256SUMS` |
| `bun run release 1.7.0` | Prepares a release, see [Releases](#releases) |
| `bun run screenshots` | Builds, then takes the screenshots in `docs/images` in light and dark mode: a file of each language, the tabs, a comparison of two e-invoices and the settings page. They are taken in Edge, or in Chrome with `-- --browser chrome` |
| `bun run icons` | Renders the extension icons from `assets/icon.svg`, and the 16 pixel one from `assets/icon-small.svg` |
| `bun run samples` | Re-creates the generated samples |
| `bun run size` | Lists the largest files, classes and functions in lines of code, how branched each function is and how the methods of each class hang together, and flags what is over the limits in `scripts/code-size/print.ts`. Name folders to look only there, such as `bun run size src`. `--sort complexity` lists functions by complexity, `--top 30` lists more and `--json` prints everything |

## Customising

- **More XML file types:** see [XML](xml.md#more-file-types).
- **Translations:** every text of the view and the settings page is in `messages/en.json`, with its German translation in `messages/de.json`. [Paraglide JS](https://inlang.com/m/gerre34r/library-inlang-paraglideJs) compiles them into typed functions in `src/paraglide/`, with plural rules and number formats for each language. To add a language, add its code to `locales` in `project.inlang/settings.json`, translate `messages/en.json` into a file of the same name, add `src/_locales/<code>/messages.json` for the description in the browser's list of extensions, and run `bun run i18n`. The names of the invoice fields are in `src/formats/xml/invoice/terms.ts`. The settings page lists the language by its own name.
- **More file languages:** [Adding a language](adding-a-language.md) describes what a new language needs, with YAML as the example.
- **Behaviour:** `src/settings/settings.ts` holds the defaults of the settings page and the settings it doesn't show: how long text may be before it moves to its own line, when attributes go one per line, and how many lines **Auto** unfolds.
- **Logging:** [Logging](logging.md) describes the levels, the format, the timings and how to log from a new module.
- **Colours, spacing and fonts:** the design tokens in `src/styles/tokens.css`. Colours are defined once for light and dark mode with `light-dark()`. The indent width is `--indent`, and `--duration` and its siblings set how long animations take.

Rebuild and reload the extension after a change.

## Commits and CI

`bun install` sets up a pre-commit hook. It formats the staged files with Prettier, then stops the commit if ESLint reports anything or the types don't check.

The code is formatted by Prettier with two spaces, double quotes and a semicolon after each statement (`.prettierrc.json`). Commits that only reformat the code are listed in `.git-blame-ignore-revs`. GitHub's blame view skips them, and `git config blame.ignoreRevsFile .git-blame-ignore-revs` makes `git blame` skip them too.

`.github/workflows/ci.yml` runs lint, the unit tests and the build on GitHub for every pull request and every push to `main`, and then the end-to-end test in the Google Chrome and the Firefox that GitHub's Ubuntu runners come with, side by side. If it fails, the screenshots are attached to the run. Changes that only touch documentation (Markdown files, `LICENSE`, `docs/`) skip the tests, and tags don't start it. **Run workflow** on the Actions tab starts it by hand. In a private repository the runs use the account's monthly Actions minutes. One run takes about four to five minutes and uses about six, as the two browsers run on runners of their own. A newer push to a pull request cancels its run still going, while every push to `main` runs to the end, so each merged pull request is tested on `main`, also when several are merged one after another.

The rules for `main` only allow changes through a pull request, and only when the `ci` job passed. This also applies to admins. The job runs last and reports the result of all others, also when a pull request only changes documentation. A workflow that doesn't start never reports, and the pull request could not be merged.

## Releases

GitHub builds and publishes each release from a tested commit of `main`. No one uploads files by hand.

1. On a branch from an up-to-date `main`, run `bun run release 1.7.0`. It sets the version in `package.json` and `src/manifest.json` and starts the notes in `docs/releases/1.7.0.md` with the pull requests since the last release.
2. Fill in the notes. CI fails while they are missing or say TODO.
3. Merge the pull request into `main`. When lint and all tests pass there, the `package` job builds the zips and the `publish` job creates the tag and the release with the zips, `SHA256SUMS` and the notes. A push to `main` with a version that has a tag already publishes nothing.

Only the `publish` job may write to the repository, and it runs no code of the project or its dependencies. Releases from 1.7.0 on are immutable: GitHub locks their tag and files, so a mistake needs a new version. A rule for `v*` tags also stops them from being moved or deleted.

To check a zip, compare its checksum with the one in `SHA256SUMS`, or build it yourself. The same commit gives the same bytes:

```sh
git checkout v1.7.0
bun install --frozen-lockfile
bun run package
```

Some trust remains. The owner of the repository could change the workflow, or publish another version by hand, which both leave a trace in the history. A signed proof that a file came from the workflow (an artifact attestation) needs a public repository or GitHub Enterprise Cloud.

## Tests

`bun run test:unit` tests the XML rules (escaping, whitespace, layout, formatting and line numbers, search, XPath and paths, the fields of e-invoices and each rule for their sums, parse errors) on [happy-dom](https://github.com/capricorn86/happy-dom), the YAML ones (Copy reads back the same values at two and four spaces, line numbers, paths and JSONPath filters, search, errors) and the JSON ones (the same, plus values kept as written and errors that keep what was read). For the tabs it tests every change to them and their groups, also over thousands of random ones, what is read back from storage, stored copies against a fake store (on and off, no room left, clean-up) and what a tab shows compared with its copy, comparisons of files and how they close with their files, reading files by address and handle, the tab strip and its group chips with the mouse and the keyboard, the menu, and the messages that move files there. For comparisons it tests the line diff against a slow exact one over random files, the changed words, the rows with hidden lines, that the formatted lines with their colours give back the formatted text of every sample, and the compare view with its layouts, notes, keys and the indentation that wrapped lines go on under. For the log it tests the entries and their fixed format, the shortened addresses of files, the batches and their limit per minute, the level and the addresses that follow the settings, the timings, that only the extension's own errors are logged, and that clicks, keys and changed fields are logged without what was typed. For PDFs it tests the values they are written with and finding the invoice, however the PDF is written, changed or damaged. Its XML parser can't read CDATA, doctypes or processing instructions, so those are covered by the end-to-end test.

`bun run test:e2e` starts Edge in the background with the built extension and checks every sample: no script errors, correct element counts, error banners for broken files, folding, Source view, Wrap, selection, hovering, search (including matches in folded parts, tags, the caret keys in the search box and the marks next to the scrollbar), Copy XPath and going back to its path, Copy text, Copy as JSON and YAML, queries that find several entries, long values and attachments, pinned opening tags, namespace hints, the fields of e-invoices, the sums of e-invoices and going to a wrong one, line numbers that match the copied text, and that Copy and Copy element give back the same XML or the same YAML values. Last, it changes every setting on the settings page and checks that a file opened afterwards uses them, the language and the accent colour included, that an open page of tabs takes the theme and the accent colour at once, and that a reset brings the defaults back. Then it opens the page of tabs with stored tabs and checks that they come back and show their files in the code font, that clicks, the keys, the menu, renaming, moving, dropped files and closing work, that a reload restores them and that a second page of tabs offers to go to the first. It makes a group from a tab's menu, names it, adds a tab, collapses and opens it, changes its colour and pin, and checks that a reload restores it and that closing it closes its tabs. With stored copies on, it changes and then deletes a file on disk and checks that its tab shows the copy with a note and a mark, that the file as it is now opens in a new tab or in place of the copy, that closing a tab deletes its copy, and that the settings page counts and clears them. It drops and picks PDFs and checks that their tabs show the invoice in them, also after a reload, and say when there is none or the PDF is encrypted. It compares two files from a tab's menu and checks the marked words, the hidden lines, F7, inline and source, swapping, that a reload restores the comparison and that closing a file closes it. Last, it moves files there with Open in tabs and with files opening in tabs, and checks that the page of tabs opens in the file's browser tab when none is open and closes that tab when one is, that Back shows the file there again, that a file already open gets no second tab and that a file opened in its own browser tab stays there. It also hands files to the browser in a new tab, as the file manager does, and checks that they move as well and that a page of tabs that opened in such a tab stays open. It answers requests like an API from a small server on this computer and checks that a click on the extension's button shows JSON, XML and YAML with every value as it was sent, that nothing is requested a second time, that Copy works on plain `http`, and that web pages stay as they are. Firefox's button can't be clicked over WebDriver BiDi, so this is skipped there. It also opens responses in the page of tabs as snapshots, compares two of them, and counts that the server got no further request. It starts a second browser where one website is allowed already, as no test can answer the browser's question for access, and checks that its responses are formatted without a click while web pages, XML with a stylesheet and other websites stay as they are. Then it sets the log to Debug and checks that the settings page and a file's page keep what happens there, with the addresses of files shortened to their names, that at Trace drawing a file is timed, that the settings page counts the entries and that Clear log deletes them. Last, it checks that installing the extension in Edge or Chrome warns about no permission, then switches on developer mode on the extensions page and checks that the browser lists no error or warning for the extension. The browser runs in English, so the texts it compares are English. Screenshots in light and dark mode and the copied text of each sample are written to `tests/out`, or to the folder in `E2E_OUT_DIR`, so several browsers can be tested at the same time.

When the page of tabs shows no file after a reload, the end-to-end test stops and says what it shows instead: the note that the tabs are open in another browser tab, the tabs and the message of the one in front, the stored tabs and the held locks. A screenshot of it goes to `tests/out/workspace-without-tree.png`, which CI attaches to the run.

The tests wait for what a page shows, never for a fixed time. `waitForElement` waits for an element and `waitUntil` for any condition of the page. Both check again after each change of the page's elements, so they also work for a page in a background tab, which draws no frames. Puppeteer's `waitForSelector` does not: for a selector with a pseudo-class, such as `:not([hidden])`, it checks again only when the page draws a frame, and so misses an element that comes later in a background tab. ESLint keeps it out of the tests. Waits for a frame, such as `afterFrames` and `animationsDone`, need the page in front.

The end-to-end test runs on Node.js 22.18 or later, because bun can't yet drive the browser over a pipe on Windows. It needs Edge, Chrome or Firefox. Pass options after `--`:

- `bun run test:e2e -- soap` tests only files whose name contains "soap"
- `bun run test:e2e -- --browser chrome` tests in Chrome
- `bun run test:e2e -- --browser firefox` tests in Firefox. Firefox can't switch between light and dark or turn motion on over WebDriver BiDi, so it sets the colour scheme as the Theme setting does, and skips the one check with motion on. Newer Firefox versions don't let the test open the settings page, so there the settings and search history checks are skipped. Firefox can't read files by their address from the page of tabs, so its checks, those of the groups, of stored copies, of comparisons and of Open in tabs are skipped there too. They run in Edge, Chrome and older Firefox versions.
- Set `BROWSER_PATH` if the browser is not installed in the default location.

## Samples

The samples are listed with their language: [XML](xml.md#samples), [YAML](yaml.md#samples) and [JSON](json.md#samples). `bun run samples` re-creates the generated ones (encodings, deep nesting, the large catalogue, the large e-invoice, the PDF with an e-invoice and the empty file). Their random content comes from a fixed seed, so the files only change when the generator does.
