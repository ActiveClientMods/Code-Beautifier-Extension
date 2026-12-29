import type { Language } from "../formats/core/language";
import { languageOf } from "../formats/languages";
import { formatOfResponse } from "../formats/response";
import { nameOfAddress } from "../shared/address";

/** What the page shows, and what differs between a local file and the response of a web server. */
export interface PageSource {
  /** The language it is written in. */
  readonly language: Language;
  /**
   * Its address, which names it in the log and in the search history. That of a file is without
   * the hash. That of a response is only host and path, as what follows can hold a password or a key.
   */
  readonly url: string;
  /** Its name, such as `invoice.xml` or `users`. */
  readonly name: string;
  /** Whether it is a local file, which the workspace can read itself, and not a response. */
  readonly isLocalFile: boolean;
}

/**
 * Finds out what a page shows: a file by its extension, a response by its content type.
 *
 * @param page - The page the content script runs in.
 * @returns What it shows, or undefined if the extension doesn't show such pages.
 */
export function readPageSource(page: Document): PageSource | undefined {
  const { location, contentType } = page;
  const name = nameOfAddress(location);
  if (location.protocol === "file:") {
    const language = languageOf(location.pathname);
    return language && { language, url: location.href.split("#")[0] ?? location.href, name, isLocalFile: true };
  }
  const format = formatOfResponse(contentType, location);
  const language = format === undefined ? undefined : languageOf(`.${format}`);
  return language && { language, url: `${location.origin}${location.pathname}`, name, isLocalFile: false };
}
