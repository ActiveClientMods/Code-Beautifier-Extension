/*
 * Local XML Beautifier: content script.
 *
 * Runs only on local files whose address ends in .xml (see manifest.json). It
 * takes the XML that Edge has already parsed, removes Edge's built-in viewer and
 * draws its own view in the same tab. It makes no network requests, stores
 * nothing and sends no messages. The only browser API it uses besides the page
 * is the clipboard, and only when a Copy button is clicked.
 */
import { readSource } from "./source"
import { createViewer } from "./viewer"

if (!document.documentElement?.classList.contains("xb-root")) createViewer(readSource())
