import type { XmlDocument } from "../../document/xml-document"
import { CLASS } from "../classes"
import type { Component } from "../component"
import { createElement } from "../dom"

const REBUILT_TITLE = "Rebuilt from what the browser parsed: quoting and entities may differ slightly from the file"

/** The unformatted XML. Its text is only built the first time it is shown, which keeps big files fast. */
export class SourceView implements Component {
  readonly element = createElement("pre", [CLASS.source, CLASS.hidden])
  readonly #xml: XmlDocument
  #filled = false

  /**
   * Creates the hidden source view.
   *
   * @param xml - The document whose source is shown.
   */
  constructor(xml: XmlDocument) {
    this.#xml = xml
  }

  /**
   * Shows or hides the view.
   *
   * @param visible - Whether it is shown.
   */
  setVisible(visible: boolean): void {
    if (visible && !this.#filled) {
      this.#filled = true
      this.element.textContent = this.#xml.sourceText
      if (this.#xml.rawText === null) this.element.title = REBUILT_TITLE
    }
    this.element.classList.toggle(CLASS.hidden, !visible)
  }
}
