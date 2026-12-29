import { m } from "../../paraglide/messages";
import { copyText } from "../clipboard";
import type { Component } from "../component";
import { createButton, setButtonContent } from "../dom";
import type { Action } from "../actions";

/** What a copy button shows and copies. */
export interface CopyButtonOptions {
  /** What the button shows. */
  readonly label: string;
  /** Names the button's action in its `data-action` attribute. */
  readonly action: Action;
  /** The tooltip, which says what is copied. */
  readonly title: string;
  /** `outline` gives the button a border, for the main action of a group. */
  readonly variant?: "ghost" | "outline";
  /** How long the button shows the outcome of a copy, in milliseconds. */
  readonly feedbackMs: number;
  /**
   * Returns the text to copy when the button is clicked, or null if there is nothing to copy.
   * If it throws, the button shows that copying failed.
   */
  readonly getText: () => string | null;
}

/** A button that copies text to the clipboard and briefly shows whether that worked. */
export class CopyButton implements Component {
  readonly element: HTMLButtonElement;
  readonly #label: string;
  readonly #feedbackMs: number;
  readonly #getText: () => string | null;
  #resetTimer: ReturnType<typeof setTimeout> | undefined;

  /**
   * Creates the button.
   *
   * @param options - Its label, tooltip and the text it copies.
   */
  constructor({ label, action, title, variant, feedbackMs, getText }: CopyButtonOptions) {
    this.#label = label;
    this.#feedbackMs = feedbackMs;
    this.#getText = getText;
    this.element = createButton({ label, action, title, variant, icon: "copy", onClick: () => void this.#copy() });
    this.element.setAttribute("aria-live", "polite");
  }

  /**
   * Enables or disables the button.
   *
   * @param disabled - Whether the button is disabled.
   */
  set disabled(disabled: boolean) {
    this.element.disabled = disabled;
  }

  /**
   * Changes the tooltip, for example to say why the button is off.
   *
   * @param title - The new tooltip.
   */
  set title(title: string) {
    this.element.title = title;
  }

  /** Copies the text and shows the outcome on the button. */
  async #copy(): Promise<void> {
    try {
      const text = this.#getText();
      if (text === null) return;
      await copyText(text);
      this.#showFeedback(true);
    } catch {
      this.#showFeedback(false);
    }
  }

  /**
   * Shows the outcome in place of the label for a moment.
   *
   * @remarks
   * The `data-feedback` attribute colours the button and lets the stylesheet animate the icon.
   *
   * @param copied - Whether the text was copied.
   */
  #showFeedback(copied: boolean): void {
    setButtonContent(this.element, copied ? "check" : "alert", copied ? m.copied() : m.copyFailed());
    this.element.dataset["feedback"] = copied ? "copied" : "failed";
    clearTimeout(this.#resetTimer);
    this.#resetTimer = setTimeout(() => {
      setButtonContent(this.element, "copy", this.#label);
      delete this.element.dataset["feedback"];
    }, this.#feedbackMs);
  }
}
