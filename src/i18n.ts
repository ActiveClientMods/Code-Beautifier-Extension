import { defineCustomClientStrategy, getLocale, locales } from "./paraglide/runtime"

/** The languages, in the order the settings page shows them: `auto` for the browser's, then the translations. */
export const LANGUAGE_CHOICES = ["auto", ...locales] as const

/** The language the page is shown in: one of the translations, or `auto` for the browser's. */
export type Language = (typeof LANGUAGE_CHOICES)[number]

/** The language the settings chose. */
let chosen: Language = "auto"

// Paraglide asks this first. Without a choice it falls back to the browser's language, then English
defineCustomClientStrategy("custom-extension", {
  getLocale: () => (chosen === "auto" ? undefined : chosen),
  setLocale: () => undefined,
})

/**
 * Shows the text of the page in a language from now on.
 *
 * @param language - The language from the settings.
 */
export function useLanguage(language: Language): void {
  chosen = language
  document.documentElement.lang = getLocale()
}
