import { JSON_LANGUAGE } from "./json/json-file";
import type { Language } from "./core/language";
import { XML } from "./xml/xml-document";
import { YAML } from "./yaml/yaml-file";

/** The languages the extension shows. Their file extensions must also be in the `matches` of manifest.json. */
export const LANGUAGES: readonly Language[] = [XML, YAML, JSON_LANGUAGE];

/**
 * Returns a language by its name.
 *
 * @param name - The name, such as `JSON`.
 * @returns The language, or undefined if there is none with that name.
 */
export function languageNamed(name: string): Language | undefined {
  return LANGUAGES.find((language) => language.name === name);
}

/**
 * Returns the language of a file by its extension.
 *
 * @param path - The path of the file, such as `/C:/data/invoice.xml`.
 * @returns The language, or undefined if none opens such files.
 */
export function languageOf(path: string): Language | undefined {
  const extension = /\.([^./]+)$/.exec(path)?.[1]?.toLowerCase();
  return LANGUAGES.find((language) => extension !== undefined && language.extensions.includes(extension));
}
