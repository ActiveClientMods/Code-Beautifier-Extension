import { defineCustomClientStrategy, getLocale, locales, type Locale, toLocale } from "../paraglide/runtime";

/** The languages, in the order the settings page shows them: `auto` for the browser's, then the translations. */
export const LANGUAGE_CHOICES = ["auto", ...locales] as const;

/** The language the page is shown in: one of the translations, or `auto` for the browser's. */
export type Language = (typeof LANGUAGE_CHOICES)[number];

/** The language the settings chose. */
let chosen: Language = "auto";

/**
 * Returns the translation for the language the browser itself is shown in.
 *
 * @remarks
 * That is the language the browser picks the extension's description in, too. It can differ
 * from the first of the browser's preferred languages, which websites are asked for.
 *
 * @returns The translation, such as `de` for a browser shown in `de-AT`, or undefined if there is
 *   none for that language or the browser doesn't say.
 */
function browserLocale(): Locale | undefined {
  if (typeof chrome === "undefined" || !chrome.i18n) return undefined;
  const language = chrome.i18n.getUILanguage();
  return toLocale(language) ?? toLocale(new Intl.Locale(language).language);
}

// Paraglide asks this first. Without a translation for it, the browser's preferred languages decide, then English
defineCustomClientStrategy("custom-extension", {
  getLocale: () => (chosen === "auto" ? browserLocale() : chosen),
  setLocale: () => undefined,
});

/**
 * Shows the text of the page in a language from now on.
 *
 * @param language - The language from the settings.
 */
export function useLanguage(language: Language): void {
  chosen = language;
  document.documentElement.lang = getLocale();
}
