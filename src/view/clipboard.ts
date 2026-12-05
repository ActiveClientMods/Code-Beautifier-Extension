import { COPY_FEEDBACK_MS } from "../settings"

/**
 * Copies text to the clipboard and briefly shows the outcome on the button that was clicked.
 *
 * @param text - The text to copy.
 * @param button - The button whose label changes to confirm the copy.
 */
export async function copyToClipboard(text: string, button: HTMLButtonElement): Promise<void> {
  const label = button.textContent
  try {
    await navigator.clipboard.writeText(text)
    button.textContent = "Copied ✓"
  } catch {
    button.textContent = "Copy failed"
  }
  setTimeout(() => {
    button.textContent = label
  }, COPY_FEEDBACK_MS)
}
