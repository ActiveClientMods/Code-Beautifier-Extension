/**
 * Code Language Beautifier content script.
 *
 * @remarks
 * Runs only on local files whose address ends in one of the extensions in manifest.json. It
 * picks the language by the extension, takes the file out of the page and shows its own view
 * in the same tab. It makes no network requests and sends no messages. It reads the settings
 * the settings page stored in this browser, and besides the page it only uses the clipboard,
 * when a Copy button is clicked.
 *
 * @packageDocumentation
 */
import { languageOf } from "./languages"
import { loadSettings } from "./stored-settings"
import { CLASS } from "./view/classes"
import { Viewer } from "./view/viewer"

const isAlreadyShown = document.getElementsByClassName(CLASS.root).length > 0
const language = languageOf(location.pathname)
if (language && !isAlreadyShown) {
  void loadSettings().then((settings) => {
    new Viewer(language.open(document, settings), settings).mount()
  })
}
