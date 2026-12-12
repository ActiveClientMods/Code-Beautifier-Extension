import type { Attachment } from "../../formats/core/syntax";
import { m } from "../../paraglide/messages";
import { CLASS } from "../classes";
import { createButton, createElement } from "../dom";
import { ACTION } from "../actions";

/** Types a new tab shows as they are. */
const VIEWABLE_TYPES = new Set(["application/pdf", "image/png", "image/jpeg", "image/gif", "image/webp"]);
/** Types a new tab shows as plain text. */
const TEXT_TYPES = new Set(["text/plain", "text/csv", "text/xml", "application/xml", "application/json"]);
/**
 * Creates the buttons that open and save an embedded file.
 *
 * @remarks
 * Open is only offered for PDFs, common images and text. Other types, such as HTML or SVG,
 * could run scripts in the new tab, so they can only be saved.
 *
 * @param attachment - The file.
 * @param urls - The object URLs of the view's attachments.
 * @returns The buttons, in a `span`.
 */
export function createAttachmentButtons(attachment: Attachment, urls: AttachmentUrls): HTMLElement {
  const box = createElement("span", CLASS.attachment);
  const fileName = attachment.fileName || m.attachmentFileName();
  const tabType = typeInTab(attachment.mimeType);
  if (tabType) {
    box.appendChild(
      createButton({
        label: m.openAttachment(),
        action: ACTION.openAttachment,
        title: m.openAttachmentTitle(),
        icon: "externalLink",
        onClick: (event) => {
          const url = urlOrDisable(urls, attachment, tabType, event);
          if (url) window.open(url, "_blank", "noopener");
        },
      }),
    );
  }
  box.appendChild(
    createButton({
      label: m.saveAttachment(),
      action: ACTION.saveAttachment,
      title: m.saveAttachmentTitle({ fileName }),
      icon: "download",
      onClick: (event) => {
        const url = urlOrDisable(urls, attachment, "application/octet-stream", event);
        if (!url) return;
        const link = box.appendChild(createElement("a"));
        link.href = url;
        link.download = fileName;
        link.click();
        link.remove();
      },
    }),
  );
  return box;
}

/**
 * Returns the type a new tab shows an attachment as.
 *
 * @param mimeType - The type the file says it has, in lower case.
 * @returns The type to open it as, or undefined if it is not opened in a tab.
 */
function typeInTab(mimeType: string): string | undefined {
  if (VIEWABLE_TYPES.has(mimeType)) return mimeType;
  if (TEXT_TYPES.has(mimeType)) return "text/plain;charset=utf-8";
  return undefined;
}

/**
 * Returns the object URL of an attachment, or disables the clicked button and says why when
 * its text is not valid base64.
 *
 * @param urls - The object URLs of the view's attachments.
 * @param attachment - The file.
 * @param type - The type to give the file.
 * @param event - The click on the button.
 * @returns The URL, or null if the text could not be decoded.
 */
function urlOrDisable(urls: AttachmentUrls, attachment: Attachment, type: string, event: MouseEvent): string | null {
  const url = urls.get(attachment, type);
  if (url === null && event.currentTarget instanceof HTMLButtonElement) {
    event.currentTarget.disabled = true;
    event.currentTarget.title = m.attachmentInvalid();
  }
  return url;
}

/**
 * The object URLs of the attachments of one view.
 *
 * @remarks
 * A URL is made the first time an attachment is opened or saved, and given again after that,
 * so a tab or a download that reads it later still can. All of them are released when the
 * view goes away.
 */
export class AttachmentUrls {
  readonly #urls = new Map<Attachment, Map<string, string>>();

  /**
   * Starts with no URLs.
   *
   * @param signal - Ends when the view goes away, which releases the URLs. Without it they last as long as the page.
   */
  constructor(signal?: AbortSignal) {
    signal?.addEventListener("abort", () => {
      this.#releaseAll();
    });
  }

  /**
   * Returns the object URL of an attachment, decoding it the first time.
   *
   * @param attachment - The file.
   * @param type - The type to give the file.
   * @returns The URL, or null if the text is not valid base64.
   */
  get(attachment: Attachment, type: string): string | null {
    const known = this.#urls.get(attachment)?.get(type);
    if (known) return known;
    let bytes: Uint8Array<ArrayBuffer>;
    try {
      bytes = Uint8Array.from(atob(attachment.base64.replace(/\s+/g, "")), (char) => char.charCodeAt(0));
    } catch {
      return null;
    }
    const url = URL.createObjectURL(new Blob([bytes], { type }));
    const byType = this.#urls.get(attachment) ?? new Map<string, string>();
    byType.set(type, url);
    this.#urls.set(attachment, byType);
    return url;
  }

  /** Releases every URL. */
  #releaseAll(): void {
    for (const byType of this.#urls.values()) for (const url of byType.values()) URL.revokeObjectURL(url);
    this.#urls.clear();
  }
}
