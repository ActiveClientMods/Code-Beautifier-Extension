import { CLASS } from "../classes"
import { createButton, createElement } from "../dom"

/** Text made of base64 characters only. */
const BASE64 = /^[A-Za-z0-9+/=\s]+$/
/** Types a new tab shows as they are. */
const VIEWABLE_TYPES = new Set(["application/pdf", "image/png", "image/jpeg", "image/gif", "image/webp"])
/** Types a new tab shows as plain text. */
const TEXT_TYPES = new Set(["text/plain", "text/csv", "text/xml", "application/xml", "application/json"])
/** How long an attachment's object URL is kept, in milliseconds. */
const URL_LIFETIME = 60_000

/**
 * Tells whether an element holds an embedded file.
 *
 * @remarks
 * E-invoices and other formats embed files as base64 in an element with a `mimeCode` or
 * `filename` attribute, such as `cbc:EmbeddedDocumentBinaryObject` in UBL and
 * `ram:AttachmentBinaryObject` in CII.
 *
 * @param element - The element, or null.
 * @returns Whether it has one of those attributes and its text is base64.
 */
export function isAttachment(element: Element | null): element is Element {
  if (!element || !(element.hasAttribute("mimeCode") || element.hasAttribute("filename"))) return false
  return BASE64.test(element.textContent)
}

/**
 * Creates the buttons that open and save an embedded file.
 *
 * @remarks
 * Open is only offered for PDFs, common images and text. Other types, such as HTML or SVG,
 * could run scripts in the new tab, so they can only be saved.
 *
 * @param element - The element that holds the file.
 * @returns The buttons, in a `span`.
 */
export function createAttachmentButtons(element: Element): HTMLElement {
  const box = createElement("span", CLASS.attachment)
  const named = element.getAttribute("filename")?.trim()
  const fileName = named !== undefined && named !== "" ? named : "attachment"
  const tabType = typeInTab(element.getAttribute("mimeCode")?.trim().toLowerCase() ?? "")
  if (tabType) {
    box.appendChild(
      createButton({
        label: "Open",
        action: "open-attachment",
        title: "Open the attachment in a new tab",
        icon: "externalLink",
        onClick: (event) => {
          const url = attachmentUrl(element, tabType, event)
          if (url) window.open(url, "_blank")
        },
      }),
    )
  }
  box.appendChild(
    createButton({
      label: "Save",
      action: "save-attachment",
      title: `Save the attachment as ${fileName}`,
      icon: "download",
      onClick: (event) => {
        const url = attachmentUrl(element, "application/octet-stream", event)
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
 * @param mimeCode - The type the file says it has, in lower case.
 * @returns The type to open it as, or undefined if it is not opened in a tab.
 */
function typeInTab(mimeCode: string): string | undefined {
  if (VIEWABLE_TYPES.has(mimeCode)) return mimeCode
  if (TEXT_TYPES.has(mimeCode)) return "text/plain;charset=utf-8"
  return undefined
}

/**
 * Decodes an attachment into an object URL that is released after a while.
 *
 * @remarks
 * If the text is not valid base64, the clicked button is disabled and says so instead.
 *
 * @param element - The element that holds the file.
 * @param type - The type of the file.
 * @param event - The click on the button.
 * @returns The URL, or null if the text could not be decoded.
 */
function attachmentUrl(element: Element, type: string, event: MouseEvent): string | null {
  let bytes: Uint8Array<ArrayBuffer>
  try {
    bytes = Uint8Array.from(atob(element.textContent.replace(/\s+/g, "")), (char) => char.charCodeAt(0))
  } catch {
    if (event.currentTarget instanceof HTMLButtonElement) {
      event.currentTarget.disabled = true
      event.currentTarget.title = "The attachment is not valid base64"
    }
    return null
  }
  const url = URL.createObjectURL(new Blob([bytes], { type }))
  setTimeout(() => {
    URL.revokeObjectURL(url)
  }, URL_LIFETIME)
  return url
}
