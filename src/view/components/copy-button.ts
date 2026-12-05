import type { Component } from "../component"
import { createButton } from "../dom"

/** What a copy button shows and copies. */
export interface CopyButtonOptions {
  readonly label: string
  /** Names the button's action in its `data-action` attribute. */
  readonly action: string
  readonly title: string
  /** How long the button shows the outcome of a copy, in milliseconds. */
  readonly feedbackMs: number
  /** Returns the text to copy when the button is clicked, or null if there is nothing to copy. */
  readonly getText: () => string | null
}

/** A button that copies text to the clipboard and briefly shows whether that worked. */
export class CopyButton implements Component {
  readonly element: HTMLButtonElement
  readonly #label: string
  readonly #feedbackMs: number
  readonly #getText: () => string | null
  #resetTimer: ReturnType<typeof setTimeout> | undefined

  /**
   * Creates the button.
   *
   * @param options - Its label, tooltip and the text it copies.
   */
  constructor({ label, action, title, feedbackMs, getText }: CopyButtonOptions) {
    this.#label = label
    this.#feedbackMs = feedbackMs
    this.#getText = getText
    this.element = createButton({
      label,
      action,
      title,
      onClick: () => void this.#copy(),
    })
  }

  /**
   * Enables or disables the button.
   *
   * @param disabled - Whether the button is disabled.
   */
  set disabled(disabled: boolean) {
    this.element.disabled = disabled
  }

  /** Copies the text and shows the outcome on the button. */
  async #copy(): Promise<void> {
    const text = this.#getText()
    if (text === null) return
    try {
      await navigator.clipboard.writeText(text)
      this.#showFeedback("Copied ✓")
    } catch {
      this.#showFeedback("Copy failed")
    }
  }

  /**
   * Shows a short message in place of the label.
   *
   * @param message - The message.
   */
  #showFeedback(message: string): void {
    this.element.textContent = message
    clearTimeout(this.#resetTimer)
    this.#resetTimer = setTimeout(() => {
      this.element.textContent = this.#label
    }, this.#feedbackMs)
  }
}
