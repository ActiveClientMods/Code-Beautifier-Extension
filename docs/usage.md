# Using it

Everything here works the same in XML, YAML and JSON files, and in [responses of websites](#websites). What is special to each language is on its own page: [XML](xml.md), [YAML](yaml.md) and [JSON](json.md).

## Features

- **Tabs:** open several files on one page, pin, rename and group their tabs, and find them again after a restart, see [Tabs](#tabs).
- **Compare:** see how two open files differ, side by side or inline, like a diff in git or an editor, see [Comparing files](#comparing-files).
- **API responses:** show JSON, XML and YAML from a web server the same way, with a click on the extension's button, see [Websites](#websites).
- **Readable at a glance:** every kind of token gets its own colour, such as tags, attributes, keys, strings, numbers, comments and namespaces. Light and dark mode follow the browser, or the theme chosen on the settings page.
- **Line numbers:** every line is numbered like the formatted text that Copy gives, so line 120 here is line 120 in your editor after pasting. Folded parts leave a gap, as in an editor, and the numbers are never selected along with the code.
- **Folding:** fold any entry, everything inside it (Alt+click), or the whole file to a depth (the buttons 1 to 5 unfold that many levels from the top). Large files open partly folded and draw folded parts only when you open them. In a long list of entries, such as thousands of products, the lines far down get their text as they come near the screen or while the browser is idle, so the file shows sooner. The browser only lays out and paints the lines near the screen, so scrolling and hovering stay smooth with tens of thousands of entries, and **Expand all** answers at once and draws what is far off screen in the background.
- **Search (Ctrl+F):** searches each line as it is shown, so in XML `<p>` finds `p` elements, `</p>` their closing tags and `&amp;` an escaped ampersand. It also finds matches inside folded parts, which the browser's own search can't see. Each match is unfolded, highlighted and scrolled into view. Switches next to the box match case (`Aa`), whole words (`ab`) or a regular expression (`.*`). When a search with `*` finds nothing, because `*` is meant as any text like in file names, a hint offers the search that does, such as `Invoice.*2026` for `Invoice*2026`.
- **Search marks:** a strip next to the scrollbar marks where the matches are in the file, with the current one stronger. A click on a mark goes to its match. Matches inside a folded part are marked at its line.
- **Search history:** searches run with Enter are kept for each file. The empty search box offers them again, newest first, with recent searches from other files below. Each one runs with the switches it had, and the **×** next to it removes it.
- **Paths and queries:** paste a path into the search box to go there, such as an XPath from Copy XPath or a validator report, or a JSONPath in YAML and JSON. A query that finds several entries, such as `//cac:InvoiceLine` or `$..containers[*]`, highlights them all, and Enter steps through them. In an e-invoice, the number of a field such as `BT-131` works too, see [XML](xml.md#paths-and-queries).
- **Sums of e-invoices:** the toolbar says whether the amounts of an invoice add up, and a note leads to the ones that don't. This is not a full validation, see [XML](xml.md#checking-the-sums).
- **Orientation:** hovering a line highlights its entry's first and last line and its indent guide. The bar at the bottom shows the path, such as `Invoice / cac:InvoiceLine[3] / cbc:ID`. Deep inside a long entry, the first lines of the entries around you stay pinned under the toolbar.
- **Long values and attachments:** values longer than 2,000 characters, such as a PDF embedded as base64 in an e-invoice, show their start and a badge like `… 1.4 MB more` that shows the rest when clicked. **Hide long values** (the eye in the toolbar) leaves only a badge like `… 1.4 MB hidden`, so an invoice with an embedded PDF reads like one without, and Source view folds lines that long the same way. Search still finds what is hidden and shows it, and Copy always copies the whole value.
- **Copying:** copy the whole file or one entry as formatted text, the selected entry's path, or its value as plain text. **Copy as JSON** in YAML files and **Copy as YAML** in JSON files convert the whole file from the toolbar, or the selected entry from the status bar.
- **Broken files:** a banner shows the error with line and column, and the view marks where reading stopped.
- **Smooth:** the Formatted / Source switch slides and the page cross-fades, unfolded parts fade in, search and every other jump scroll smoothly and light up the line once they arrive. Hover tints appear at once and fade out, so nothing lags behind the pointer.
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
| Always format this site (the globe left of Copy) | Opens the settings page with the website of a response filled in, to allow it, see [Websites](#websites). Only on responses of websites that aren't allowed yet. |
| Open in tabs (the window left of Copy) | Moves the file to [Tabs](#tabs). Its own browser tab closes, or becomes Tabs if that page isn't open yet. A response opens there as a snapshot and stays open. Private windows don't have it. |
| Copy | Copies the whole file, formatted (in Source view: as the browser read it) |
| Copy element, Copy entry, Copy value | Copies the selected entry, formatted |
| Copy text | Copies the selected entry's value as plain text. It is off for entries that hold others. |
| Copy XPath, Copy path | Copies the selected entry's path, for example `/Invoice/cac:InvoiceLine[3]/cbc:ID` or `$.spec.containers[0].image` |

Every icon button shows its name when you hover it.

## Tabs

Click the extension's button in the browser's toolbar to open **Tabs**, a page that holds several files in tabs, as an editor does. Clicking it again brings that page to the front. On an API response that isn't formatted yet, the button formats it instead, see [Websites](#websites). At first the button may sit in the extensions menu behind the puzzle piece: pin it there to keep it in the toolbar.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/tabs-dark.png">
  <img alt="Several files in tabs: a pinned JSON file, a group of e-invoices and two more files, with the embedded PDF of the invoice in front hidden behind its badge" src="images/tabs-light.png">
</picture>

- **Opening files:** click **+** after the tabs, or drop files anywhere on the page. Only `.xml`, `.yaml`, `.yml`, `.json` and `.pdf` files open, and a note names any other file that was left out. In Edge and Chrome a file that is already open goes to its tab instead of opening twice.
- **E-invoices in PDFs:** a tab shows the XML invoice embedded in a ZUGFeRD or Factur-X PDF, with a note that the pages of the PDF aren't shown. A PDF without an invoice, or an encrypted one, says so. This works in Tabs only: a PDF opened directly still opens in the browser's own PDF viewer. See [XML](xml.md#invoices-in-pdfs).
- **The same view:** each tab shows its file as a browser tab of its own would, with its own folding, search, selection and scroll position. Ctrl+F and the other keys work in the tab in front.
- **Pinning:** pinned tabs stay in front of the others and have no **×**, so they don't get closed by mistake. **Close other tabs** and **Close tabs to the right** leave them open too.
- **Renaming:** give a tab a name of its own, such as `Order 4711` for `invoice.xml`. An empty name goes back to the file's name. Tabs of files with the same name show their folder, such as `invoice.xml · A`, until one of them is renamed.
- **Groups:** **Add to new group** in a tab's menu puts the tab in a group and lets you type the group's name. A group's tabs stay together behind a chip with its name and share a line in its colour. Click the chip to collapse the group to just the chip, with the number of its tabs, and click it again to open it. **Add to** a group, in the menu of another tab, adds that tab, and so does dropping a tab on the chip. Drag the chip to move the whole group. The group's menu, from a right click on the chip or **Group:** in a tab's menu, renames it, collapses it, pins it with all its tabs, gives it one of eight colours, ungroups its tabs or closes them all. A pinned tab that joins a group takes the group's pin.
- **Many tabs:** tabs that don't fit in one row get narrower, down to a few letters of their names, and then the row scrolls sideways. The mouse wheel scrolls it too, and a tab that comes to the front scrolls into view. **Many tabs** on the settings page lets them keep their whole names and scroll instead, or go on in more rows.
- **Remembered:** the tabs, their order, names and pins, their groups and the tab in front come back the next time the page opens, also after a restart. A tab reads its file from your disk when it is first shown, so it shows the file as it is now. **Reload from disk** in the tab's menu reads it again.
- **After a restart:** the browser asks once more before the extension may read a file you opened. The tab is marked and shows **Allow**, and one click lets it read the file again.
- **Files that are gone:** when a file was moved, renamed or deleted, its tab is marked and shows **Try again** and **Choose file…**. The file you choose opens in that tab, which keeps its place, name and pin. Hover a tab to see where its file is and why it is marked.
- **Stored copies:** with **Keep copies of files** on in the settings, which is off by default, each file a tab shows is also stored in the browser. When the file is gone, or the browser asks again before it may be read, the tab shows the stored copy instead, with a note that says so and when it was stored. When the file has other content than its copy, such as a temporary file a PDF reader used again for another attachment, the tab shows the copy too, with an amber dot, so the other file never takes its place unnoticed. The note offers **Show the file as it is now**, which stores it in place of the copy, **Open it in a new tab**, which keeps both, and **Keep the copy**. **Reload from disk** always shows the file as it is now if it can be read. Closing a tab deletes its copy, and the settings page shows how many copies are stored and clears them.
- **Moving a file here:** **Open in tabs** in a file's toolbar moves it to Tabs, where it opens in a tab in front. Its own browser tab closes, or, if Tabs isn't open yet, becomes that page, and **Back** shows the file there on its own again. In Firefox its own tab always closes. With **Open local files** set to **In tabs** on the settings page, every local file goes here as soon as it opens, before the browser shows it in its own tab. A file your file manager opens in the browser still gets a new browser tab for a moment, as the browser creates it before any extension hears of it. In Edge and Chrome the extension moves the file as soon as that tab is created, which it can do with its access to local files (see [Privacy](privacy.md)). To open files with no browser tab at all, use **+** or drop them on Tabs. Files in private windows always stay in their own tab. **Open in its own browser tab** in a tab's menu shows a file on its own again, where it stays.
- **API responses:** **Open in tabs** on a response opens a snapshot of it here, see [Websites](#websites).
- **The same file again:** in Edge and Chrome, a file that is already open brings its tab to the front. When the file at that address has other content by now, such as a temporary file that a PDF reader used again for another attachment, it opens in a new tab and the earlier tab keeps what it showed.
- **One page of tabs:** only one can be open at a time, so changes in one never overwrite the other. A second one offers to go to the first.
- **In Firefox:** Firefox doesn't let the extension open a file again later, so the files you open there last until the page closes, and their tabs aren't remembered.

| Action | What it does |
| --- | --- |
| Click a tab, or **Left** and **Right** on the tabs | Brings that tab to the front. **Home** and **End** go to the first and the last tab. |
| **×** on a tab, a middle click, or **Delete** | Closes the tab. The tab to its right comes to the front, or else the one to its left. |
| **⋯** on a tab, a right click, **Shift+F10** or the menu key | Opens the tab's menu: **Pin** or **Unpin**, **Rename**, **Reload from disk**, **Open in its own browser tab**, **Compare with…**, **Add to new group**, **Add to** a group, **Remove from group** and the menu of its group, **Close**, **Close other tabs** and **Close tabs to the right** |
| Double-click a tab, or **F2** | Renames it. **Enter** or a click elsewhere keeps the new name, **Esc** keeps the old one. |
| Drag a tab, or **Ctrl+Shift+Left** and **Right** | Moves it. Pinned tabs stay in front of the others, a tab in a group stays in it, and other tabs go around groups. |
| Click a group's chip, or **Enter** on a collapsed group | Collapses the group to its chip, or opens it again. When the tab in front is in the group, the nearest tab outside it comes to the front. The arrow keys pass over hidden tabs and stop on a collapsed group without opening it. |
| Right-click a chip, or **Shift+F10** on a collapsed group | Opens the group's menu: **Rename group**, **Collapse group** or **Expand group**, **Pin group** or **Unpin group**, the eight colours, **Ungroup** and **Close group** |
| **F2** on a collapsed group | Renames the group |
| Drag a chip, or **Ctrl+Shift+Left** and **Right** on a collapsed group | Moves the group with its tabs |
| Drop a tab on a chip | Adds the tab to that group |
| **+**, or files dropped on the page | Opens the files in new tabs |

## Websites

An address that answers with data instead of a page, such as an API or a raw file on GitHub, shows as plain text in the browser. Click the extension's button in the browser's toolbar and it looks like a local file, with folding, search, paths and Copy. After a reload the browser shows its own view again, unless you allow the website.

- **Always format a website:** click the globe in the toolbar of a response, then **Allow** on the settings page, where the website is filled in. The browser asks you to confirm. From then on its responses are formatted as they open.
- **Allowed sites:** the settings page lists them under **Websites**. Type a name such as `api.example.com`, or `*.example.com` for every website under it, and remove one with **×**. `localhost:8080` works too, but the browser's permission covers every port of a host.
- **On every website:** a switch above the list. The browser asks for access to all websites then. The extension only looks at the type of each page, and touches none that is not a response.
- **Comparing responses:** **Open in tabs** (the window left of Copy) opens the response as a snapshot in [Tabs](#tabs), and its own browser tab stays open. Reload it there, format it and open it in tabs again, then choose **Compare with…** in the tab's menu. Snapshots of the same address show their time, such as `users · 2:32:05 PM`, and those of different websites their host. A snapshot never asks the server again, isn't stored, and is gone when Tabs closes.
- **Limits of snapshots:** responses above about 10 MB don't fit in Tabs, and a note says so. For XML in most browsers the text of the snapshot is rebuilt from what the browser read, and broken XML has no snapshot, as the browser gives only the part before the error.
- **What it formats:** JSON (`application/json`, `text/json` and every type that ends in `+json`), XML (`application/xml` and `text/xml`) and YAML (`text/yaml` and `text/x-yaml`). Plain text counts when its address ends in `.json`, `.xml`, `.yaml` or `.yml`. Web pages are never touched: there the button opens [Tabs](#tabs). On allowed websites, XML with a stylesheet of its own stays as the website intended until you click the button.
- **Values stay as they were sent:** large numbers, `1.50`, repeated keys and the order of keys are not changed, in the view and in what Copy gives. For XML the browser gives extensions only what it parsed, see [XML](xml.md#limitations).
- **Nothing is requested again:** the extension formats what the browser has already loaded. That matters for the answer to a form, which a second request would send again.
- **Errors too:** a response with an error status, such as 404 or 500, is formatted when it holds data.
- **Not possible:** browsers download some types instead of showing them, such as `application/yaml` and `application/soap+xml`, and Firefox also types that end in `+json`. Edge and Chrome show RSS and Atom feeds as plain text, so they only count when the address ends in `.xml`. Some websites forbid downloads from their pages, so saving an embedded file can fail there.
- **In Firefox:** JSON needs Firefox's own JSON viewer turned off, see [Firefox](install.md#firefox). With it on, the button opens Tabs.

## Comparing files

**Compare with…** in a tab's menu lists the other open files. Choose one, and a new tab shows how the two differ, the file of the first tab on the left. Changed lines are tinted, red for removed and green for added, and the words that changed within a line are marked more strongly.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/compare-dark.png">
  <img alt="An e-invoice compared with its corrected copy side by side: the changed amounts, number and note are marked, and unchanged lines are hidden behind bars" src="images/compare-light.png">
</picture>

- **Formatted or source:** by default the formatted text is compared, with its colours and the line numbers of the formatted view, so two files that only differ in their layout count as the same, and a note says so. **Source** compares the files as they are, line by line.
- **Side by side or inline:** **Side by side** shows both files next to each other, with an empty place where one has lines the other doesn't. **Inline** lists the removed lines of each change above the added ones, as `git diff` does.
- **Only the changes:** three unchanged lines are shown before and after each change, and the rest is hidden behind a bar such as **Show 240 unchanged lines** that shows them on a click. The toolbar counts the added and removed lines, such as `+12 −5`.
- **From change to change:** **F7** and the arrow buttons go to the next change, **Shift+F7** to the previous one, and the toolbar shows where you are, such as **Change 2 of 7**.
- **Swap sides:** the arrows button puts the other file on the left.
- **Very different files:** files with more than 2,000 removed and added lines are not compared line by line, which would take too long. Everything between their first and last difference is shown as removed and added, and a note says so.
- **Remembered:** a comparison is a tab like any other, which can be pinned, renamed, grouped and moved, and it comes back with its layout and sides after a restart. It reads its files through their tabs, so it shows what they show, and it compares them again when one of them is reloaded. Closing either file closes the comparison too, while **Close other tabs** on a comparison keeps its two files open.

## Settings

Right-click the extension's icon and choose **Options**, or open **Details** on the extensions page and then **Extension options**. The settings are kept in the browser, so they apply to every file you open in it.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/settings-dark.png">
  <img alt="The settings page" src="images/settings-light.png">
</picture>

- **Appearance:** the language (the browser's, English or Deutsch), the theme (System, Light or Dark), the accent colour that marks what is selected, focused, switched on or in front (Violet, Blue, Teal, Green or Pink), whether long lines wrap when a file opens, and how many opening lines stay pinned under the toolbar (Off, 3, 5 or 8).
- **Opening files:** whether local files open in their own tab or in [Tabs](#tabs), how far files unfold when they open (as much as fits in about 3,000 lines, levels 1 to 3, or everything), from how many characters values are shortened, and whether shortened values start hidden.
- **Websites:** the websites whose responses are formatted as they open, or every website, see [Websites](#websites).
- **Copy:** the copy indentation (2 spaces, 4 spaces or a tab).
- **Tabs:** what tabs do when they don't fit in one row (Shrink, Scroll or Wrap), and whether copies of the files in [Tabs](#tabs) are stored. It also shows how many copies are stored and their size, and clears them.
- **Search:** whether searches are remembered and how many per file. It also shows how many searches are stored and clears them.
- **Log:** how much the extension logs (Off, Errors, Warnings, Info, Debug or Trace), and whether it writes the whole addresses of files or only their names. It also shows how many entries are stored, downloads them as a file and clears them. See [Logging](logging.md).

Every change is saved at once, and the header at the top of the page says so. The page itself takes a new language, theme and accent colour at once, and an open page of tabs takes the theme, the accent colour, **Many tabs** and **Keep copies of files** at once. Files you open or reload afterwards use the settings.
