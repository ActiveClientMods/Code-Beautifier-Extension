import { m } from "../../paraglide/messages";
import type { OpenedFile } from "../../formats/core/language";
import { splitLongLines } from "../../formats/core/long-lines";
import type { Settings } from "../../settings/settings";
import { CLASS } from "../classes";
import type { Component } from "../component";
import { createElement } from "../dom";
import { appendMoreBadge, expandLongValue } from "../tree/long-values";

/**
 * The unformatted file. Its text is only built the first time it is shown, which keeps big files fast.
 *
 * @remarks
 * While long values are hidden, lines longer than the length from which values are shortened
 * show only a badge with their size, which shows the line when clicked. Copy still copies the
 * whole file.
 */
export class SourceView implements Component {
  readonly element = createElement("pre", [CLASS.source, CLASS.hidden]);
  readonly #file: OpenedFile<object>;
  readonly #longLineLength: number;
  #hideLongLines: boolean;
  #filled = false;

  /**
   * Creates the hidden source view.
   *
   * @param file - The file whose source is shown.
   * @param settings - From how many characters on a line is long, and whether long lines start hidden.
   */
  constructor(file: OpenedFile<object>, settings: Pick<Settings, "longValueLength" | "hideLongValues">) {
    this.#file = file;
    this.#longLineLength = settings.longValueLength;
    this.#hideLongLines = settings.hideLongValues;
    this.element.addEventListener("click", (event) => {
      const badge = event.target instanceof Element ? event.target.closest(`.${CLASS.more}`) : null;
      if (badge) expandLongValue(badge);
    });
  }

  /**
   * Shows or hides the view.
   *
   * @param visible - Whether it is shown.
   */
  setVisible(visible: boolean): void {
    if (visible && !this.#filled) {
      this.#filled = true;
      this.#fill();
      if (this.#file.isSourceRebuilt) this.element.title = m.sourceRebuilt();
    }
    this.element.classList.toggle(CLASS.hidden, !visible);
  }

  /**
   * Shows long lines as they are, or as a badge with their size.
   *
   * @param hide - Whether long lines show only a badge.
   */
  setHideLongLines(hide: boolean): void {
    if (hide === this.#hideLongLines) return;
    this.#hideLongLines = hide;
    if (this.#filled) this.#fill();
  }

  /** Writes the text of the file into the view, with long lines folded while they are hidden. */
  #fill(): void {
    const text = this.#file.sourceText;
    if (!this.#hideLongLines) {
      this.element.textContent = text;
      return;
    }
    const fragment = document.createDocumentFragment();
    for (const part of splitLongLines(text, this.#longLineLength)) {
      if (part.kind === "text") fragment.append(part.text);
      else appendMoreBadge(fragment, { shown: "", hidden: part.text }, undefined);
    }
    this.element.replaceChildren(fragment);
  }
}
