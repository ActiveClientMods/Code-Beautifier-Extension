/**
 * Files dropped anywhere on the page of tabs, with an overlay that shows where they can be
 * dropped while they are dragged.
 *
 * @packageDocumentation
 */
import { m } from "../../paraglide/messages";
import { CLASS } from "../../view/classes";
import { createElement } from "../../view/dom";
import { createIcon } from "../../view/icons";
import { droppedFiles, type PickedFile } from "../storage/file-access";

/**
 * Creates the overlay that shows where files can be dropped, hidden until files are dragged over the page.
 *
 * @returns The overlay.
 */
export function createDropOverlay(): HTMLElement {
  const overlay = createElement("div", CLASS.dropOverlay);
  overlay.append(createIcon("plus"), createElement("span", undefined, m.dropFilesHere()));
  overlay.hidden = true;
  return overlay;
}

/**
 * Hands files dropped anywhere on the page to a callback, and shows the overlay while they are dragged.
 *
 * @param overlay - The overlay, from {@link createDropOverlay}.
 * @param onFiles - Called with the dropped files.
 */
export function listenToDrops(overlay: HTMLElement, onFiles: (files: PickedFile[]) => void): void {
  const carriesFiles = (event: DragEvent): boolean => event.dataTransfer?.types.includes("Files") === true;
  document.addEventListener("dragover", (event) => {
    if (!carriesFiles(event)) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
    overlay.hidden = false;
  });
  document.addEventListener("dragleave", (event) => {
    if (event.relatedTarget === null) overlay.hidden = true;
  });
  document.addEventListener("drop", (event) => {
    overlay.hidden = true;
    if (!carriesFiles(event) || !event.dataTransfer) return;
    event.preventDefault();
    void droppedFiles(event.dataTransfer).then(onFiles);
  });
}
