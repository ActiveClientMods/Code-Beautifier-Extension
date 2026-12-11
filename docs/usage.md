# Using it

Everything here works the same in XML, YAML and JSON files. What is special to each language is on its own page: [XML](xml.md), [YAML](yaml.md) and [JSON](json.md).

## Features

- **Readable at a glance:** every kind of token gets its own colour, such as tags, attributes, keys, strings, numbers, comments and namespaces. Light and dark mode follow the browser, or the theme chosen on the settings page.
- **Line numbers:** every line is numbered like the formatted text that Copy gives, so line 120 here is line 120 in your editor after pasting. Folded parts leave a gap, as in an editor, and the numbers are never selected along with the code.
- **Folding:** fold any entry, everything inside it (Alt+click), or the whole file to a depth (the buttons 1 to 5 unfold that many levels from the top). Large files open partly folded and draw folded parts only when you open them. In a long list of entries, such as thousands of products, the lines far down get their text as they come near the screen or while the browser is idle, so the file shows sooner. The browser only lays out and paints the lines near the screen, so scrolling and hovering stay smooth with tens of thousands of entries, and **Expand all** answers at once and draws what is far off screen in the background.
- **Search (Ctrl+F):** searches each line as it is shown, so in XML `<p>` finds `p` elements, `</p>` their closing tags and `&amp;` an escaped ampersand. It also finds matches inside folded parts, which the browser's own search can't see. Each match is unfolded, highlighted and scrolled into view. Switches next to the box match case (`Aa`), whole words (`ab`) or a regular expression (`.*`). When a search with `*` finds nothing, because `*` is meant as any text like in file names, a hint offers the search that does, such as `Invoice.*2026` for `Invoice*2026`.
- **Search marks:** a strip next to the scrollbar marks where the matches are in the file, with the current one stronger. A click on a mark goes to its match. Matches inside a folded part are marked at its line.
- **Search history:** searches run with Enter are kept for each file. The empty search box offers them again, newest first, with recent searches from other files below. Each one runs with the switches it had, and the **×** next to it removes it.
- **Paths and queries:** paste a path into the search box to go there, such as an XPath from Copy XPath or a validator report, or a JSONPath in YAML and JSON. A query that finds several entries, such as `//cac:InvoiceLine` or `$..containers[*]`, highlights them all, and Enter steps through them.
- **Orientation:** hovering a line highlights its entry's first and last line and its indent guide. The bar at the bottom shows the path, such as `Invoice / cac:InvoiceLine[3] / cbc:ID`. Deep inside a long entry, the first lines of the entries around you stay pinned under the toolbar.
- **Long values and attachments:** values longer than 2,000 characters, such as a PDF embedded as base64 in an e-invoice, show their start and a badge like `… 1.4 MB more` that shows the rest when clicked. **Hide long values** (the eye in the toolbar) leaves only a badge like `… 1.4 MB hidden`, so an invoice with an embedded PDF reads like one without, and Source view folds lines that long the same way. Search still finds what is hidden and shows it, and Copy always copies the whole value.
- **Copying:** copy the whole file or one entry as formatted text, the selected entry's path, or its value as plain text. **Copy as JSON** in YAML files and **Copy as YAML** in JSON files convert the whole file from the toolbar, or the selected entry from the status bar.
- **Broken files:** a banner shows the error with line and column, and the view marks where reading stopped.
- **Smooth:** the Formatted / Source switch slides and the page cross-fades, unfolded parts fade in, search and every other jump scroll smoothly and light up the line once they arrive, and the toolbar casts a soft shadow once the page scrolls under it. Hover tints appear at once and fade out, so nothing lags behind the pointer.
- **In your language:** the view and the settings page are in English and German. They follow the language the browser is shown in, or the language chosen on the settings page. Counts and sizes are written the way the language writes numbers, such as `24.308 Elemente` in German.
- **Accessible:** everything works with the keyboard and has a visible focus ring, including moving through the tree, folding and selecting. Text meets WCAG AA contrast in both modes, and Windows high contrast is respected. With reduced motion turned on in the system, every change happens at once.

## Mouse and keyboard

| Action | What it does |
| --- | --- |
| Hover a line | Highlights the entry it belongs to and shows its path in the bottom bar |
| Click a line | Selects the entry. Click again or press Esc to deselect. |
| Arrow before a line, or the `…` badge | Folds or unfolds. **Alt+click** does the same for everything inside. |
| **Tab** into the tree, then the arrow keys | **Up** and **Down** select the entry above or below. **Right** unfolds, or goes to the first child. **Left** folds, or goes to the parent. **Home** and **End** go to the first and last entry. **Enter** folds or unfolds, **Alt+Enter** everything inside too. A click in the tree lets the keys start from there. |
| A pinned line under the toolbar | Goes to that entry and selects it |
| A badge like `… 3,980 more characters` | Shows the rest of a long value |
| Collapse all, 1 to 5, Expand all | Folds everything, unfolds that many levels from the top, or unfolds everything (the arrows and numbers in the toolbar) |
| Search box or **Ctrl+F** | Searches when you press **Enter**, not while you type. Then **Enter** and **Shift+Enter** (or F3) go to the next and previous match, **Esc** clears the search and keeps the selection. |
| Click into the empty search box, or **Down** in it | Lists earlier searches of this file, then **Recent in other files**. **Up** and **Down** mark one, **Enter** or a click runs it, **Shift+Delete** or **×** removes it, and **Clear history of this file** removes the file's own. Typing in the box filters the list on **Down**. |
| A mark next to the scrollbar | Goes to that match. Hover it to see the match's line number. |
| `Aa`, `ab`, `.*` in the search box, or **Alt+C**, **Alt+W**, **Alt+R** | Match case, match whole words, or read the search as a regular expression (JavaScript syntax). With regular expressions on, text starting with `/` is searched, not gone to as a path. |
| A path or query in the search box | Goes to the entry it names, or steps through the entries it finds, see [XML](xml.md#paths-and-queries) and [YAML](yaml.md#paths-and-queries) |
| Path in the bottom bar | Click a name to jump to that entry |
| Formatted / Source | Switches between the formatted view and the unformatted file |
| Wrap (the button left of Copy) | Switches line wrapping on or off in this file until it is reloaded. Whether files open wrapped is set on the settings page. |
| Hide long values (the eye left of Copy) | Shows long values only as a badge with their size, and folds lines that long in Source view, in this file until it is reloaded. A click on a badge shows that value. Whether files open with long values hidden is set on the settings page. |
| Copy | Copies the whole file, formatted (in Source view: as the browser read it) |
| Copy element, Copy entry, Copy value | Copies the selected entry, formatted |
| Copy text | Copies the selected entry's value as plain text. It is off for entries that hold others. |
| Copy XPath, Copy path | Copies the selected entry's path, for example `/Invoice/cac:InvoiceLine[3]/cbc:ID` or `$.spec.containers[0].image` |

Every icon button shows its name when you hover it.

## Settings

Right-click the extension's icon and choose **Options**, or open **Details** on the extensions page and then **Extension options**. The settings are kept in the browser, so they apply to every file you open in it.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/settings-dark.png">
  <img alt="The settings page" src="images/settings-light.png">
</picture>

- **Appearance:** the language (the browser's, English or Deutsch), the theme (System, Light or Dark), whether long lines wrap when a file opens, and how many opening lines stay pinned under the toolbar (Off, 3, 5 or 8).
- **Opening files:** how far files unfold when they open (as much as fits in about 3,000 lines, levels 1 to 3, or everything), from how many characters values are shortened, and whether shortened values start hidden.
- **Copy:** the copy indentation (2 spaces, 4 spaces or a tab).
- **Search:** whether searches are remembered and how many per file. It also shows how many searches are stored and clears them.

The page itself takes a new language and theme at once. Files you open or reload afterwards use the settings.
