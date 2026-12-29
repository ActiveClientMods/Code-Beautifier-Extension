import type { Settings } from "../settings/settings";
import { CLASS } from "./classes";
import { prepareCopying } from "./clipboard";
import { createElement } from "./dom";
import { applyAccent, applyTheme } from "./theme";

/**
 * Shows a view as the whole page, in place of the document's content, which must already be empty.
 *
 * @remarks
 * The page of a local file is the browser's document of that file, often an XML document
 * without `html`, `head` or `body`. So they are built here, with the title the tab shows.
 *
 * @param view - The view's element.
 * @param title - The title of the page.
 * @param look - Whether the page is light or dark, or follows the system, and its accent colour.
 */
export function showAsPage(view: HTMLElement, title: string, look: Pick<Settings, "theme" | "accent">): void {
  const root = createElement("html", CLASS.root);
  applyTheme(root, look.theme);
  applyAccent(root, look.accent);
  const head = createElement("head");
  head.appendChild(createElement("title", undefined, title));
  const body = createElement("body");
  body.appendChild(view);
  prepareCopying(body);
  root.append(head, body);
  document.appendChild(root);
}
