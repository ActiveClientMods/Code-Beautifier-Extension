/**
 * Tabs that show the response of a web server as it was when its page was open.
 *
 * @packageDocumentation
 */
import type { Language } from "../../formats/core/language";
import { languageNamed } from "../../formats/languages";
import type { OpenRequest } from "../../shared/messages";
import { tabLanguageOf } from "../storage/file-access";
import type { Tab } from "../state/workspace";

/**
 * Returns the language a tab shows its file in. That of a response is known from its content
 * type, as its name, such as `users`, often has no extension.
 *
 * @param tab - The tab.
 * @returns The language, or undefined if a tab can't show such files.
 */
export function languageOfTab({ name, location }: Tab): Language | undefined {
  return location.kind === "response" ? languageNamed(location.language) : tabLanguageOf(name);
}

/**
 * Makes a new tab for a response.
 *
 * @param request - The request to open it.
 * @returns The tab, or undefined if the request is for a file or in a language no tab shows.
 */
export function responseTabFor({ name, url, response }: OpenRequest): Tab | undefined {
  if (!response || !languageNamed(response.language)) return undefined;
  return { id: crypto.randomUUID(), name, location: { kind: "response", url, ...response }, pinned: false };
}

/**
 * Finds the tab that shows the same response already, such as after a second click on Open in
 * tabs. The same address asked for again is another response.
 *
 * @param tabs - The open tabs.
 * @param tab - The tab of the response.
 * @returns The other tab, or undefined if there is none.
 */
export function sameResponse(tabs: readonly Tab[], { location }: Tab): Tab | undefined {
  if (location.kind !== "response") return undefined;
  return tabs.find(
    ({ location: other }) =>
      other.kind === "response" && other.url === location.url && other.takenAt === location.takenAt,
  );
}
