import { CLASS } from "../../view/classes";
import type { Component } from "../../view/component";
import { createElement } from "../../view/dom";

/** How long a notice stays, in milliseconds. */
const NOTICE_MS = 6000;

/** A short notice at the bottom of the workspace, such as that a file type can't be opened. */
export class PageNotice implements Component {
  readonly element = createElement("div", CLASS.workspaceNotice);
  #timer: ReturnType<typeof setTimeout> | undefined;

  /** Creates the notice, hidden until it has something to say. */
  constructor() {
    this.element.setAttribute("role", "status");
    this.element.hidden = true;
  }

  /**
   * Shows a notice for a few seconds, in place of the one before.
   *
   * @param text - The notice.
   */
  show(text: string): void {
    clearTimeout(this.#timer);
    this.element.textContent = text;
    this.element.hidden = false;
    this.#timer = setTimeout(() => {
      this.element.hidden = true;
    }, NOTICE_MS);
  }
}
