import type { Attachment } from "../../formats/core/syntax"
import { m } from "../../paraglide/messages"
import { CLASS } from "../classes"
import { createButton, createElement } from "../dom"

/** Types a new tab shows as they are. */
const VIEWABLE_TYPES = new Set(["application/pdf", "image/png", "image/jpeg", "image/gif", "image/webp"])
/** Types a new tab shows as plain text. */
const TEXT_TYPES = new Set(["text/plain", "text/csv", "text/xml", "application/xml", "application/json"])
/** How long an attachment's object URL is kept, in milliseconds. */
const URL_LIFETIME = 60_000

/**
 * Creates the buttons that open and save an embedded file.
 *
 * @remarks
 * Open is only offered for PDFs, common images and text. Other types, such as HTML or SVG,
 * could run scripts in the new tab, so they can only be saved.
 *
 * @param attachment - The file.
 * @returns The buttons, in a `span`.
 */
export function createAttachmentButtons(attachment: Attachment): HTMLElement {
  const box = createElement("span", CLASS.attachment)
  const fileName = attachment.fileName || m.attachmentFileName()
  const tabType = typeInTab(attachment.mimeType)
  if (tabType) {
    box.appendChild(
      createButton({
        label: m.openAttachment(),
        action: "open-attachment",
        title: m.openAttachmentTitle(),
        icon: "externalLink",
        onClick: (event) => {
          const url = attachmentUrl(attachment, tabType, event)
          if (url) window.open(url, "_blank")
        },
      }),
    )
  }
  box.appendChild(
    createButton({
      label: m.saveAttachment(),
      action: "save-attachment",
      title: m.saveAttachmentTitle({ fileName }),
      icon: "download",
      onClick: (event) => {
        const url = attachmentUrl(attachment, "application/octet-stream", event)
        if (!url) return
        const link = box.appendChild(createElement("a"))
        link.href = url
        link.download = fileName
        link.click()
        link.remove()
      },
    }),
  )
  return box
}

/**
 * Returns the type a new tab shows an attachment as.
 *
 * @param mimeType - The type the file says it has, in lower case.
 * @returns The type to open it as, or undefined if it is not opened in a tab.
 */
function typeInTab(mimeType: string): string | undefined {
  if (VIEWABLE_TYPES.has(mimeType)) return mimeType
  if (TEXT_TYPES.has(mimeType)) return "text/plain;charset=utf-8"
  return undefined
}

/**
 * Decodes an attachment into an object URL that is released after a while.
 *
 * @remarks
 * If the text is not valid base64, the clicked button is disabled and says so instead.
 *
 * @param attachment - The file.
 * @param type - The type of the file.
 * @param event - The click on the button.
 * @returns The URL, or null if the text could not be decoded.
 */
function attachmentUrl(attachment: Attachment, type: string, event: MouseEvent): string | null {
  let bytes: Uint8Array<ArrayBuffer>
  try {
    bytes = Uint8Array.from(atob(attachment.base64.replace(/\s+/g, "")), (char) => char.charCodeAt(0))
  } catch {
    if (event.currentTarget instanceof HTMLButtonElement) {
      event.currentTarget.disabled = true
      event.currentTarget.title = m.attachmentInvalid()
    }
    return null
  }
  const url = URL.createObjectURL(new Blob([bytes], { type }))
  setTimeout(() => {
    URL.revokeObjectURL(url)
  }, URL_LIFETIME)
  return url
}
