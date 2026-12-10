/**
 * Code Language Beautifier content script.
 *
 * @remarks
 * Runs only on local files whose address ends in one of the extensions in manifest.json. It
 * picks the language by the extension, takes the file out of the page and shows its own view
 * in the same tab. It makes no network requests and sends no messages. It reads the settings
 * the settings page stored in this browser and keeps the searches run in each file there, but
 * never in a private window. Besides the page it only uses the clipboard, when a Copy button
 * is clicked.
 *
 * @packageDocumentation
 */
import { useLanguage } from "./i18n"
import { languageOf } from "./languages"
import { SearchHistory } from "./search-history"
import { loadSettings } from "./stored-settings"
import { CLASS } from "./view/classes"
import { showAsPage } from "./view/page"
import { Viewer } from "./view/viewer"

const isAlreadyShown = document.getElementsByClassName(CLASS.root).length > 0
const language = languageOf(location.pathname)
if (language && !isAlreadyShown) {
  void loadSettings()
    .then((settings) => {
      useLanguage(settings.language)
      const isPrivate = chrome.extension?.inIncognitoContext === true
      const history =
        settings.rememberSearches && !isPrivate
          ? new SearchHistory(location.href.split("#")[0] ?? location.href, settings.searchesPerFile)
          : null
      const file = language.open(document, settings)
      showAsPage(new Viewer(file, settings, history).element, file.fileName, settings.theme)
    })
    .catch((error: unknown) => {
      // viewer.css hides the browser's page until the view replaces it, so it shows again
      document.firstElementChild?.setAttribute("data-xb-failed", "")
      throw error
    })
}
