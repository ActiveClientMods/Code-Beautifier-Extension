import { m } from "../../paraglide/messages"
import type { OpenedFile } from "../../language/language"
import { CLASS } from "../classes"
import type { Component } from "../component"
import { createElement } from "../dom"

/** The unformatted file. Its text is only built the first time it is shown, which keeps big files fast. */
export class SourceView implements Component {
  readonly element = createElement("pre", [CLASS.source, CLASS.hidden])
  readonly #file: OpenedFile<object>
  #filled = false

  /**
   * Creates the hidden source view.
   *
   * @param file - The file whose source is shown.
   */
  constructor(file: OpenedFile<object>) {
    this.#file = file
  }

  /**
   * Shows or hides the view.
   *
   * @param visible - Whether it is shown.
   */
  setVisible(visible: boolean): void {
    if (visible && !this.#filled) {
      this.#filled = true
      this.element.textContent = this.#file.sourceText
      if (this.#file.isSourceRebuilt) this.element.title = m.sourceRebuilt()
    }
    this.element.classList.toggle(CLASS.hidden, !visible)
  }
}
