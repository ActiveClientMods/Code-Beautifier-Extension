/**
 * Local XML Beautifier content script.
 *
 * @remarks
 * Runs only on local files whose address ends in `.xml` (see manifest.json). It takes the
 * XML that the browser has already parsed, removes the browser's built-in viewer and shows
 * its own view in the same tab. It makes no network requests, stores nothing and sends no
 * messages. Besides the page, it only uses the clipboard, when a Copy button is clicked.
 *
 * @packageDocumentation
 */
import { XmlDocument } from "./document/xml-document"
import { CLASS } from "./view/classes"
import { Viewer } from "./view/viewer"

const isAlreadyShown = document.getElementsByClassName(CLASS.root).length > 0
if (!isAlreadyShown) new Viewer(XmlDocument.fromPage()).mount()
