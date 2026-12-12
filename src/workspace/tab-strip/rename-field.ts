/**
 * The field that takes the place of a tab's name or a group's chip while it is renamed.
 *
 * @packageDocumentation
 */
import { CLASS } from "../../view/classes";
import { createElement } from "../../view/dom";

/** Where a name is typed and what it starts with. */
export interface RenameField {
  /** The tab's element, which can't be dragged meanwhile and gets the focus back afterwards. */
  readonly element: HTMLElement;
  /** The part the field takes the place of. */
  readonly replaced: Element;
  /** What the field starts with. */
  readonly value: string;
  /** What the field is called, for screen readers. */
  readonly label: string;
}

/**
 * Puts a field in place of a part of a tab, for a new name. Enter or leaving the field keeps
 * the name, Escape keeps the old one. Clicks in the field stay there.
 *
 * @param field - Where the name is typed and what it starts with.
 * @param onDone - Called once with the new name, or null if the old one is kept, before the tab gets the focus back.
 */
export function editInPlace(field: RenameField, onDone: (value: string | null) => void): void {
  const { element, replaced, value, label } = field;
  element.draggable = false;
  const input = createElement("input", CLASS.tabRename);
  input.value = value;
  input.setAttribute("aria-label", label);
  input.spellcheck = false;
  replaced.replaceWith(input);
  let isDone = false;
  const finish = (keep: boolean): void => {
    if (isDone) return;
    isDone = true;
    onDone(keep ? input.value : null);
    element.focus();
  };
  input.addEventListener("keydown", (event) => {
    event.stopPropagation();
    if (event.key === "Enter") finish(true);
    else if (event.key === "Escape") finish(false);
  });
  input.addEventListener("blur", () => {
    finish(true);
  });
  for (const type of ["click", "dblclick", "mousedown", "contextmenu"]) {
    input.addEventListener(type, (event) => {
      event.stopPropagation();
    });
  }
  input.focus();
  input.select();
}
