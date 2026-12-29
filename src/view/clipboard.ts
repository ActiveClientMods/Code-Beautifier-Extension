import { CLASS } from "./classes";
import { createElement } from "./dom";

/** The empty frame that texts are copied from on pages without a clipboard, see {@link prepareCopying}. */
let copyFrame: HTMLIFrameElement | undefined;

/**
 * Returns the clipboard of the page.
 *
 * @returns The clipboard, or undefined on pages from plain `http` addresses, which get none.
 */
function pageClipboard(): Clipboard | undefined {
  const { clipboard }: { readonly clipboard?: Clipboard } = navigator;
  return clipboard;
}

/**
 * Makes copying possible on pages from plain `http` addresses. Call it when the page is built.
 *
 * @remarks
 * Such pages only have the browser's older copy command, which works in HTML documents alone.
 * The page of an XML response is none, so the text is copied from an empty frame, which is one.
 * The frame must be there before the click, or the browser doesn't count the click for it.
 *
 * @param body - Where the frame goes.
 */
export function prepareCopying(body: HTMLElement): void {
  if (pageClipboard()) return;
  copyFrame = createElement("iframe", CLASS.copyFrame);
  copyFrame.tabIndex = -1;
  copyFrame.ariaHidden = "true";
  body.appendChild(copyFrame);
}

/**
 * Copies a text to the clipboard. Browsers allow it only while they handle a click.
 *
 * @param text - The text.
 * @throws When the browser refuses.
 */
export async function copyText(text: string): Promise<void> {
  const clipboard = pageClipboard();
  if (clipboard) await clipboard.writeText(text);
  else copyWithCommand(text);
}

/**
 * Copies a text with the copy command, which copies what is selected: the text in a field of
 * the frame. The focus then goes back to where it was.
 *
 * @param text - The text.
 * @throws When the browser refuses.
 */
function copyWithCommand(text: string): void {
  const page = copyFrame?.contentDocument;
  if (!page) throw new Error("The page has nowhere to copy from");
  const focused = document.activeElement;
  const field = page.body.appendChild(page.createElement("textarea"));
  try {
    field.value = text;
    field.focus();
    field.select();
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- Pages from plain http have nothing newer
    if (!page.execCommand("copy")) throw new Error("The browser did not copy");
  } finally {
    field.remove();
    if (focused instanceof HTMLElement) focused.focus({ preventScroll: true });
  }
}
