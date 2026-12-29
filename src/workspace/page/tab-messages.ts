/**
 * What a tab shows in place of its file, or over it: that no file is open, that the file is
 * being read, why it can't be read, why two files can't be compared, and that the view shows the
 * stored copy of a file, only the invoice in a PDF, or a response as it was.
 *
 * @packageDocumentation
 */
import { m } from "../../paraglide/messages";
import { getLocale } from "../../paraglide/runtime";
import { CLASS } from "../../view/classes";
import { createButton, createElement } from "../../view/dom";
import { createIcon, type IconName } from "../../view/icons";
import type { ResponseLocation } from "../state/workspace";
import type { ReadFailure } from "../storage/file-access";
import type { CopyStatus } from "../storage/file-copies";
import { ACTION, type Action } from "../../view/actions";

/** Why a tab shows the stored copy of its file, and when the copy was stored. */
export interface ShownCopy {
  /** Why the copy is shown: the file has other text now, can't be read, or needs permission again. */
  readonly status: Extract<CopyStatus, "changed" | "gone" | "locked">;
  /** When the copy was stored, in milliseconds since 1970. */
  readonly savedAt: number;
}

/** What the buttons of a tab whose file can't be read do. */
export interface ProblemActions {
  /** Reads the file again, which may ask for permission. */
  readonly readAgain: () => void;
  /** Lets the user pick the file again, such as after it moved. */
  readonly chooseFile: () => void;
  /** Closes the tab. */
  readonly close: () => void;
}

/** What the buttons of the note over a stored copy do. */
export interface CopyNoteActions {
  /** Reads the file again, which may ask for permission. */
  readonly readAgain: () => void;
  /** Shows the file as it is now, in place of the copy. */
  readonly showFileNow: () => void;
  /** Opens the file as it is now in a new tab, next to the copy. */
  readonly openFileNowInNewTab: () => void;
  /** Lets the user pick the file again, such as after it moved. */
  readonly chooseFile: () => void;
  /** Keeps showing the copy, without the note. */
  readonly keepCopy: () => void;
}

/** What the buttons of a comparison whose file can't be read do. */
export interface ComparisonProblemActions {
  /** Brings the tab whose file can't be read to the front. */
  readonly showTab: () => void;
  /** Closes the comparison's tab. */
  readonly close: () => void;
}

/**
 * Tells whether a tab shows the stored copy of its file.
 *
 * @param status - What the tab shows, compared with the copy.
 * @returns Whether it shows the copy.
 */
export function showsCopy(status: CopyStatus): status is ShownCopy["status"] {
  return status === "changed" || status === "gone" || status === "locked";
}

/**
 * Creates what the workspace shows when no file is open.
 *
 * @returns The element.
 */
export function createEmptyState(): HTMLElement {
  const element = createElement("section", CLASS.workspaceEmpty);
  element.append(createTitle("file", m.workspaceEmptyTitle()), createElement("p", undefined, m.workspaceEmptyHint()));
  return element;
}

/**
 * Creates what a tab shows while its file is read.
 *
 * @param name - The name of the tab's file.
 * @returns The element.
 */
export function createLoading(name: string): HTMLElement {
  const element = createElement("section", CLASS.tabMessage);
  element.appendChild(createElement("p", undefined, m.loadingFile({ name })));
  return element;
}

/**
 * Creates what a tab shows when its file can't be read: why, and what can be done.
 *
 * @param name - The name of the tab's file.
 * @param reason - Why the file can't be read.
 * @param actions - What the buttons do.
 * @returns The element.
 */
export function createProblem(name: string, reason: ReadFailure, actions: ProblemActions): HTMLElement {
  const needsPermission = reason === "needs-permission";
  const { title, hint } = {
    unreadable: { title: m.fileUnreadableTitle({ name }), hint: m.fileUnreadableHint() },
    "needs-permission": { title: m.fileNeedsPermissionTitle({ name }), hint: m.fileNeedsPermissionHint() },
    "pdf-without-invoice": { title: m.pdfWithoutInvoiceTitle({ name }), hint: m.pdfWithoutInvoiceHint() },
    "pdf-encrypted": { title: m.pdfEncryptedTitle({ name }), hint: m.pdfEncryptedHint() },
  }[reason];
  const buttons = createActions(
    createButton({
      label: needsPermission ? m.allowReading() : m.tryAgain(),
      action: needsPermission ? ACTION.allowReading : ACTION.tryAgain,
      variant: "outline",
      onClick: actions.readAgain,
    }),
    createButton({ label: m.chooseFile(), action: ACTION.chooseFile, icon: "folderOpen", onClick: actions.chooseFile }),
    createButton({ label: m.closeTab(), action: ACTION.closeTab, onClick: actions.close }),
  );
  const element = createElement("section", CLASS.tabMessage);
  element.append(createTitle("alert", title), createElement("p", undefined, hint), buttons);
  return element;
}

/**
 * Creates the note over a view that shows the invoice in a PDF.
 *
 * @returns The note.
 */
export function createPdfNote(): HTMLElement {
  return createElement("p", CLASS.fileNote, m.pdfNote());
}

/**
 * Creates the note over a view that shows a response: when it was taken, and that it isn't kept.
 *
 * @param response - The response.
 * @returns The note.
 */
export function createResponseNote({ takenAt, isRebuilt }: ResponseLocation): HTMLElement {
  const date = new Intl.DateTimeFormat(getLocale(), { dateStyle: "medium", timeStyle: "medium" }).format(takenAt);
  const texts = [m.responseNote({ date }), ...(isRebuilt ? [m.responseRebuiltNote()] : [])];
  return createElement("p", CLASS.fileNote, texts.join(" "));
}

/**
 * Creates what a comparison shows when the file of one of its tabs can't be read.
 *
 * @param name - The name of the tab whose file can't be read.
 * @param actions - What the buttons do.
 * @returns The element.
 */
export function createComparisonProblem(name: string, actions: ComparisonProblemActions): HTMLElement {
  const buttons = createActions(
    createButton({ label: m.showTab(), action: ACTION.showTab, variant: "outline", onClick: actions.showTab }),
    createButton({ label: m.closeTab(), action: ACTION.closeTab, onClick: actions.close }),
  );
  const element = createElement("section", CLASS.tabMessage);
  element.append(createTitle("alert", m.compareSideProblem({ name })), buttons);
  return element;
}

/**
 * Creates the note over a view that shows the stored copy of a file: why, when the copy was
 * stored, and what can be done.
 *
 * @param name - The name of the tab's file.
 * @param copy - Why the view shows the copy, and when it was stored.
 * @param actions - What the buttons do.
 * @returns The note.
 */
export function createCopyNote(name: string, copy: ShownCopy, actions: CopyNoteActions): HTMLElement {
  const date = new Intl.DateTimeFormat(getLocale(), { dateStyle: "medium", timeStyle: "short" }).format(copy.savedAt);
  const texts = {
    changed: { title: m.copyChangedTitle({ name }), hint: m.copyChangedHint({ date }) },
    gone: { title: m.fileUnreadableTitle({ name }), hint: m.copyGoneHint({ date }) },
    locked: { title: m.fileNeedsPermissionTitle({ name }), hint: m.copyLockedHint({ date }) },
  }[copy.status];
  const button = (label: string, action: Action, onClick: () => void): HTMLButtonElement =>
    createButton({ label, action, variant: "outline", onClick });
  const choices = {
    changed: [
      button(m.showFileNow(), ACTION.showFileNow, actions.showFileNow),
      button(m.openFileNowInNewTab(), ACTION.openFileNowInNewTab, actions.openFileNowInNewTab),
    ],
    gone: [
      button(m.tryAgain(), ACTION.tryAgain, actions.readAgain),
      button(m.chooseFile(), ACTION.chooseFile, actions.chooseFile),
    ],
    locked: [button(m.allowReading(), ACTION.allowReading, actions.readAgain)],
  }[copy.status];
  const note = createElement("section", CLASS.copyNote);
  note.setAttribute("role", "status");
  note.append(
    createTitle("alert", texts.title),
    createElement("p", undefined, texts.hint),
    createActions(...choices, button(m.keepStoredCopy(), ACTION.keepStoredCopy, actions.keepCopy)),
  );
  return note;
}

/**
 * Creates the heading of a message, with an icon before its text.
 *
 * @param icon - The icon.
 * @param text - The text.
 * @returns The heading.
 */
function createTitle(icon: IconName, text: string): HTMLElement {
  const title = createElement("h2");
  title.append(createIcon(icon), text);
  return title;
}

/**
 * Creates the row of buttons of a message.
 *
 * @param buttons - The buttons, in order.
 * @returns The row.
 */
function createActions(...buttons: HTMLButtonElement[]): HTMLElement {
  const row = createElement("div", CLASS.tabMessageActions);
  row.append(...buttons);
  return row;
}
