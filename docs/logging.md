# Logging

The extension can keep a log of what it does: the files it opens, the tabs that open and close, the settings that change, every click on a button, and the errors it runs into. It helps to find out what went wrong. The log stays on this device until you download it.

## Using it

On the settings page, **Log level** sets how much is logged. Each level keeps its own records and the more severe ones:

| Level | What it keeps |
| --- | --- |
| Off | Nothing |
| Errors | What failed, such as stored tabs that can't be read, and errors nothing else caught |
| Warnings | Also what went wrong but was handled, such as a file that can't be read. The default |
| Info | Also the main steps: scripts starting, files opening and moving to Tabs, tabs opening and closing, settings changing |
| Debug | Also every click on a button, every changed field, every shortcut, files dropped, files read and stored, comparisons |
| Trace | Also clicks elsewhere, named keys such as Enter, each search as you type, and each change of the tabs |

The level applies at once in every open page. **Stored log** shows how many entries there are, **Download** saves them as a `.log` file in the browser's downloads, and **Clear log** deletes them. The log keeps the entries of the last 7 days, at most 20,000. Older ones are deleted as new ones come in.

Every entry is also written to the console of its page, so with DevTools open you can watch it as it happens. The content script logs to the console of the file's page, the page of tabs and the settings page to their own, and the background script to the console of its service worker (Edge and Chrome) or its background page (Firefox).

## What it never holds

The log holds the names and addresses of files, the names of buttons and the numbers that describe what happened. It never holds the contents of files or what you type: of a text field only the length of its text, of a search only its length and its switches, and of a key only named keys and shortcuts. In private windows the log stays in the page's console and is never stored. See [Privacy](privacy.md).

## The format

Every entry is one line, with its fields in a fixed order:

```text
2026-12-12T09:15:30.123Z INFO  workspace  3f9a1c2e workspace.tabs Opened tab invoice.xml {"name":"invoice.xml","location":"url"}
```

1. The time in UTC, as ISO 8601 with milliseconds.
2. The level: `TRACE`, `DEBUG`, `INFO`, `WARN`, `ERROR` or `FATAL`, padded to five characters.
3. The script: `content` (a file's own page), `background`, `options` (the settings page) or `workspace` (Tabs), padded to ten.
4. The page load: eight random hexadecimal digits for each page load or run of the background script, which tell two files open at the same time apart.
5. The part of the extension, such as `workspace.tabs`, `workspace.storage`, `view.search` or `ui` for clicks and keys.
6. The message, with its values in place. Line breaks in it are written as `\n`, so an entry never takes two lines.
7. The properties as JSON, if there are any.

A downloaded log starts with a few lines that begin with `#`: the version, the browser, when it was downloaded and how many entries it holds. Then come the entries, oldest first, so the log can be read, searched and sorted line by line.

## How it works

The log is built on [LogTape](https://logtape.org), which has no dependencies, runs in every browser and costs almost nothing for records below the level. The code is in `src/log/`:

| File | What it does |
| --- | --- |
| `logging.ts` | `getLog` for a module's logger, `startLogging` for each script, and the level that follows the settings |
| `levels.ts` | The levels the settings page offers |
| `entry.ts` | What an entry holds, and how a record of LogTape becomes one with plain JSON values |
| `format.ts` | The fixed format of a line, and of a downloaded log |
| `batch.ts` | Collects entries for a second, or up to 100, and stores or sends them together |
| `log-store.ts` | The log in its own IndexedDB database, with its limits |
| `log-file.ts` | Downloads, counts and clears the log for the settings page |
| `interactions.ts` | One listener each for clicks, changes, keys and drops on the whole page |

Each script starts its log once it has read the settings. The page of tabs, the settings page and the background script store their entries themselves. The content script runs in the file's page, which can't open the extension's IndexedDB, so it sends its entries in batches to the background script with the `log-entries` message, and the background script stores them. Uncaught errors and rejected promises are logged by every script.

## Adding to it

Get a logger for the part of the extension at the top of the module, and log with a message and properties:

```ts
import { getLog } from "../../log/logging";

const log = getLog("workspace", "tabs");

log.info("Opened tab {name}", { name: tab.name, tab: tab.id });
log.warning("Could not read {name}: {reason}", { name, reason });
log.error("Could not store the tabs {error}", { error });
```

- **Category:** the folder and, where it helps, the module, such as `"workspace", "storage"`. It shows as `workspace.storage`.
- **Message:** a short sentence in the past tense for what happened. Values in `{braces}` are taken from the properties. Keep the words fixed and the values in properties, so entries can be searched for.
- **Properties:** plain values that help, such as ids, counts, sizes and times in milliseconds as `ms`. An `Error` is written with its name, message and stack. Texts are cut at 1,000 characters.
- **Level:** `error` for what failed, `warning` for what went wrong but was handled, `info` for main steps a user would recognise, `debug` for single actions and reads, `trace` for what happens many times a second.
- **Never** log the contents of a file, a search text or anything else the user typed.

A button, menu command or field with a `data-action` (see `src/view/actions.ts`) is logged by its action name without any code of its own.

To send entries somewhere else, add a LogTape sink in `createSinks` in `logging.ts`. The limits of the stored log are `MAX_ENTRIES` and `MAX_AGE_MS` in `log-store.ts`, and the default level is `logLevel` in `src/settings/settings.ts`.
