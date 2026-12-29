# Adding a language

The extension shows XML, YAML and JSON. All three go through the same view, Copy, line numbers, search, paths and pinned lines. A new language only says how its files are read and how their lines are written. This page lists what that takes, in the order to do it. YAML (`src/formats/yaml/`) is the worked example. JSON (`src/formats/json/`) is a smaller one, with its own parser and closing lines.

## How it fits together

```
manifest.json matches ──► content.ts ──► languageOf(path) ──► Language.open(page, settings)
                                                                   │
                                                                   ▼
                                                         OpenedFile<N>
                                                         ├─ nodes        top-level nodes
                                                         ├─ syntax       Syntax<N>
                                                         ├─ stats, sourceText, error
                                                                   │
                         ┌──────────────────┬──────────────────────┼──────────────────────┐
                         ▼                  ▼                      ▼                      ▼
                     TreeView          Formatter              findMatches             StatusBar
                  (DomTokenSink)       (TextSink)            (TextSink, one line)    (paths)
```

The shared parts live in `src/formats/core/`:

| File | What it is |
| --- | --- |
| `language.ts` | `Language` (opens a file from the page or reads it from its text), `OpenedFile<N>` (the opened file), `ParseError`, `FileStats` |
| `syntax.ts` | `Syntax<N>`: the one interface that describes a language's nodes |
| `token-sink.ts` | `TokenKind`, `TokenSink` and `TextSink`: where lines are written to |
| `formatter.ts` | Copy and line numbers, for any `Syntax` |
| `find.ts` | Search, for any `Syntax` |

Three patterns carry the design:

- **Strategy:** `Syntax<N>` is everything the view needs to know about a language. The view, Copy and search never look at a node themselves.
- **Bridge:** a language writes a line as tokens into a `TokenSink`. `DomTokenSink` draws them, `TextSink` joins them into text. So what is copied always matches what is shown, and line numbers match the copied text.
- **Registry:** `LANGUAGES` in `src/formats/languages.ts` picks the language by the file extension.

`N` is the type of the language's nodes. XML uses the browser's DOM `Node`. YAML builds an outline of `OutlineNode`s (`src/formats/core/outline-node.ts`), which also gets it JSONPath for free (`JsonPaths` in `json-path.ts`). Use whatever is easiest, as long as each node is an object (the view keeps nodes in `WeakMap`s).

## 1. Check how the browser shows the file

The content script only runs on pages the browser shows. Open a local file of the new type in Edge and Chrome before writing code:

- Is it shown, or downloaded? Downloads can't be fixed by an extension.
- What is `document.contentType`? XML is parsed by the browser. Most other text types are shown as `text/plain` with the whole text in `document.body.textContent`, which is the easy case. JSON is `application/json`, with the text in a `pre` and an empty element next to it for the browser's own viewer, so it reads the `pre`.

The type comes from the system. On Windows, YAML is shown as `text/plain` in both browsers, even without a registered type. Ubuntu registers it as `application/yaml`, which Chrome downloads, so the CI workflow registers `.yaml` and `.yml` as plain text before the end-to-end test. Check the new type on Linux too, and add it to that step if it is downloaded there.

## 2. Decide what the lines are

Every node has one of three shapes (`Shape<N>` in `syntax.ts`):

| Shape | Meaning | XML | YAML |
| --- | --- | --- | --- |
| `line` | A line that is not an entry. It can't be selected and has no path. | text, comments, processing instructions | comments, `%YAML`, `---` and `...` markers |
| `leaf` | An entry on one line, with its sub-lines | `<a>text</a>`, `<a/>` | `key: value`, `- item` |
| `block` | An entry with children on lines of their own. It folds. | an element with child elements | `key:` with a map or list under it |

A block may have a last line (`writeClosingLine`), like an XML closing tag. Languages without one, like YAML or Python, leave that method out. The view then has no closing line and folds to `key: …`.

Decide what an entry is called (`entryKind`: `"element"`, `"entry"` or `"value"`). The toolbar, the status bar and the tooltips use it to pick their words, in every language of the page. A new kind needs its own variant in the messages that have a `kind` selector in `messages/`.

## 3. Implement `Syntax<N>`

Required:

- `shapeOf(node)`: the node's shape, with its children for a block.
- `parentOf(node)`: the node it is in, or null at the top level. Search and paths use it to unfold the way to a node.
- `writeLine(node, sink)`: writes the node's line, or a block's first line, into the sink.
- `paths`: a `PathSyntax<N>` (see step 5).
- `entryKind`.

Optional:

- `writeClosingLine(node, sink)`: a block's last line.
- `verbatimReason(node)`: why a leaf is shown exactly as in the file (XML: `xml:space="preserve"`). The reason becomes a tooltip.
- `attachmentOf(node)`: an embedded file on a line, which gets Open and Save buttons.

Write `Syntax` methods with method syntax (`shapeOf(node: N): Shape<N>`), not as arrow function properties. That keeps a `Syntax<YourNode>` usable where the viewer expects a `Syntax<object>`.

### Writing lines

Everything a line shows goes through the sink:

- `sink.token(kind, text)` for each piece, with its `TokenKind`.
- A line break inside a token's text starts a sub-line, which gets its own line number. The third argument says how it is indented:
  - `same`: like the line (XML text over several lines)
  - `deeper`: one level deeper (a YAML block scalar's content)
  - `exact`: the break is content and the next line starts at the margin (XML CDATA)
- `sink.lineBreak("same" | "deeper")` starts a sub-line between tokens, such as the next attribute of a long XML tag. Search and the pinned lines write into one-line sinks, where this becomes a space.
- `sink.part("closingTag", write)` groups tokens the view styles as a whole.

Values and texts of kind `value` or `text` longer than `longValueLength` are shortened in the view behind a badge. Copy always gets the whole text. So write long content, such as base64 or a block of text, as one token, not one token per line.

Keep spacing and indentation out of tokens where you can. The sinks indent each level and each sub-line themselves.

### Token kinds

Reuse the kinds in `TokenKind` where they fit: `punctuation`, `key`, `value` (strings), `number`, `keyword` (`true`, `null`), `comment`, `anchor`, `typeTag` and the XML ones. A new kind needs three changes:

1. Add it to `TokenKind` in `src/formats/core/token-sink.ts`.
2. Map it to a class in `TOKEN_CLASSES` in `src/view/tree/dom-token-sink.ts` and add the class to `CLASS` in `src/view/classes.ts`.
3. Give the class a colour in `src/styles/tree.css`, using one of the `--syntax-*` tokens from `tokens.css`, so light and dark mode work.

## 4. Implement `OpenedFile<N>` and `Language`

`OpenedFile<N>` holds the opened file: its `nodes`, its `syntax`, `stats` (entries and depth, shown in the toolbar), `sourceText` for Source view, and `error`.

For errors:

- `error` is the first error, with a line and column when the parser knows them. The banner shows that line from `sourceText` with a caret under the column.
- `errorTitle` is the banner's title, such as "This file is not valid YAML".
- `stopsAtError` is true when the parser stops at the first error, as browsers do with XML. The view then marks where reading stopped. YAML's parser goes on, so YAML shows everything it understood and only reports the error.

`Language` has a `name`, its `extensions` (lower case, without the dot), `open(page, settings)`, which reads the file out of the page and empties the page, and `read(text, fileName, settings)`, which reads the same file from its text. For a `text/plain` page, `open` takes the text and hands it to the same constructor `read` uses:

```ts
const text = page.body.textContent;
page.replaceChildren();
```

`decodeFile` in `src/formats/core/decode.ts` turns the bytes of a file into that text, by its byte order mark or the encoding its XML declaration names.

Settings such as `copyIndent` are passed in when the language needs them. YAML needs the indentation to line up `- name: web` with the keys under it.

## 5. Paths

`PathSyntax<N>` powers the breadcrumbs, Copy XPath or Copy path, and going to a path pasted into the search box:

- `kind` (`"xpath"` or `"path"`, which names the path on Copy XPath or Copy path and in the empty search box) and `example` (shown in tooltips).
- `stepOf(node)`: one breadcrumb, with an optional label (XML shows `id`, YAML shows the first key of a list item).
- `pathOf(node)` and `findAll(path)`. The entries `findAll` returns for a path from `pathOf` must include the node.
- `isPath(text)`: whether the search box holds a path. Keep this strict. YAML only takes `$`, `$.` and `$[`, so searching for `${HOME}` or `/var/log` still searches.

## 6. Register it

1. Add the language to `LANGUAGES` in `src/formats/languages.ts`.
2. Add `file:///*.ext` and `file:///*.EXT` for each extension to the `matches` in `src/manifest.json`. The unit test in `tests/unit/formats/languages.test.ts` fails when the two lists differ.
3. Add its content types to `src/formats/response.ts`, and its file extensions to the ones plain text is recognised by there. The unit test in `tests/unit/formats/response.test.ts` fails when an extension is missing.
4. A library for the parser goes in `dependencies` with `bun add`. It is bundled into the content script, which runs on every file the manifest matches. The `yaml` library grew the script from about 80 KB to about 300 KB, which still loads in a few milliseconds. A much larger parser would be a reason to build one content script per language instead.

## 7. Test it

- **Samples:** add a few files to `samples/`: everyday ones, one that shows every feature of the language, and a broken one. Keep the broken one's error on a known line.
- **Unit tests** (`tests/unit/formats/`, see `yaml/yaml.test.ts`):
  - Copy reads back the same: parse the original and the copied text with an independent parser and compare the values.
  - Copy reads back the same with another indentation, such as four spaces.
  - Line numbers match the lines of the copied text.
  - Every entry's path leads back to it, and `isPath` tells paths from searches.
  - The first error is reported with its line and column.
- **End-to-end test** (`tests/e2e/formats.ts`): add a `Format` for the language in `createFormats`. It needs the entry noun, whether reading stops at errors, a path that matches nothing, `describe` (an independent parse with the counts the toolbar must show and a canonical form of the content) and `resolvePath`. Add the extension to the file filter in `tests/e2e/run.ts`. The test then opens each sample and checks the toolbar counts, folding, selection, search, paths, Copy, line numbers, Source view and Wrap.

Run `bun run lint`, `bun run test:unit`, `bun run test:e2e` and `node tests/e2e/run.ts --browser chrome`. Look at the screenshots in `tests/out/` in light and dark mode.

## 8. Document it

Update the README: the feature list, the samples table, the layout under Development, and the limitations. Mention the new file types in the description in `manifest.json`.

## What YAML taught

- **Copy must keep the meaning.** XML ignores most whitespace, but in YAML indentation is meaning. The YAML outline keeps every scalar, anchor, tag and comment as written and only changes indentation, and only in ways that keep the meaning. Lines inside quoted and plain scalars lose their leading spaces, which YAML ignores there. Block scalars keep the indentation they have beyond their own.
- **Comments end a line.** A comment found in the middle of a line, such as after `- ` before a map, moves to the end of that line.
- **Some short forms only fit in some places.** `- name: web` puts a map's first key on the item's line. That only works when the value fits on that line, so a first key with a block scalar or a multi-line value keeps its own line.
- **One file can hold several documents.** Each becomes a block under its `---`, so it folds on its own, and paths are looked up in each document in turn.
- **Test against an independent parser.** Comparing parsed values, not text, catches every case where formatting changed the meaning.
