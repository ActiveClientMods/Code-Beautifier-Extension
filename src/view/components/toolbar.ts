import type { FileStats } from "../../formats/core/language";
import type { Checks, EntryKind } from "../../formats/core/syntax";
import { m } from "../../paraglide/messages";
import { CLASS } from "../classes";
import type { Component } from "../component";
import { createButton, createDivider, createElement, setPressed } from "../dom";
import { withViewTransition } from "../motion";
import type { Observable } from "../observable";
import type { TreeView } from "../tree/tree-view";
import type { ViewMode } from "../viewer";
import { CopyButton } from "./copy-button";
import { createStamp, createStampValue, formatCount } from "./stamp";
import { createSumsFact } from "./sums-note";
import { ACTION, levelAction } from "../actions";

const LEVELS = [1, 2, 3, 4, 5] as const;

/** What the toolbar shows and controls. */
export interface ToolbarOptions {
  /** The name of the file, shown first in the stamp. */
  readonly fileName: string;
  /** How many entries the file has and how deeply they nest. */
  readonly stats: FileStats;
  /** What an entry is called. */
  readonly entryKind: EntryKind;
  /** What checking the sums of the file found, or null if it has none to check. */
  readonly checks: Checks<object> | null;
  /** The search box, shown between the title and the controls. */
  readonly search: Component;
  /** The view the fold buttons act on. */
  readonly tree: Pick<TreeView, "showLevels">;
  /** Whether the formatted view or the source is shown. */
  readonly mode: Observable<ViewMode>;
  /** Whether long lines wrap. */
  readonly wrap: Observable<boolean>;
  /** Whether long values show only their badge. */
  readonly hideLong: Observable<boolean>;
  /** Returns the text the Copy button copies. */
  readonly copyText: () => string;
  /** How long the Copy button shows the outcome, in milliseconds. */
  readonly copyFeedbackMs: number;
  /** Copies the whole file in another language, or null in languages that have none. */
  readonly copyConverted: ConvertedCopy | null;
  /** What the toolbar offers besides the view itself. */
  readonly actions: PageActions;
}

/** What a page offers in the toolbar besides the view itself. Missing ones get no button. */
export interface PageActions {
  /** Moves the file to the workspace. */
  readonly openInTabs?: () => void;
  /** Opens a copy of the response in the workspace, while the page stays open. */
  readonly takeSnapshot?: () => void;
  /** Leads to where the website of the response can be allowed. */
  readonly alwaysFormat?: () => void;
}

/** Copies the whole file in another language. */
export interface ConvertedCopy {
  /** The name of the other language, such as JSON. */
  readonly name: string;
  /** Returns the file in the other language. */
  readonly getText: () => string;
  /** Why the file can't be converted, shown on the button while it is off, or null if it can. */
  readonly offBecause: string | null;
}

/**
 * The bar at the top of the page.
 *
 * @remarks
 * The stamp on the left: the file name, how many entries it has and how deeply they nest, in
 * ruled cells, and in an e-invoice whether its sums add up. On the right: search, then the switch between the formatted view and the
 * source, folding to a depth, line wrapping, hiding long values, Always format this site and Open
 * in tabs where the page has them, and Copy, in YAML and JSON also Copy as JSON or YAML. Controls that only apply to
 * the formatted view are hidden in Source view. In a narrow window the buttons move to a second
 * row together, below the stamp and search.
 */
export class Toolbar implements Component {
  readonly element = createElement("div", CLASS.toolbar);

  /**
   * Creates the toolbar.
   *
   * @param options - What it shows and controls.
   */
  constructor({
    fileName,
    stats,
    entryKind,
    checks,
    search,
    tree,
    mode,
    wrap,
    hideLong,
    copyText,
    copyFeedbackMs,
    copyConverted,
    actions: { openInTabs, takeSnapshot, alwaysFormat },
  }: ToolbarOptions) {
    const name = createStampValue(CLASS.fileName, fileName);
    name.title = fileName;
    const depth = createStampValue(CLASS.depth, formatCount(stats.depth));
    depth.title = m.depthTitle({ kind: entryKind });
    const stamp = createStamp([
      [m.stampFile(), name],
      [m.stampCount({ kind: entryKind }), createStampValue(CLASS.entryCount, formatCount(stats.entries))],
      [m.stampDepth(), depth],
      ...(checks ? [createSumsFact(checks)] : []),
    ]);

    const controls = createElement("div", CLASS.toolbarControls);
    controls.append(
      createViewSwitch(mode),
      createDivider(CLASS.formattedOnly),
      createFoldButtons(tree),
      createDivider(),
      createWrapButton(wrap),
      createHideLongButton(hideLong),
      ...(alwaysFormat ? [createAlwaysFormatButton(alwaysFormat)] : []),
      ...(openInTabs ? [createOpenInTabsButton(m.openInTabsTitle(), openInTabs)] : []),
      ...(takeSnapshot ? [createOpenInTabsButton(m.takeSnapshotTitle(), takeSnapshot)] : []),
      createCopyButtons(copyText, copyConverted, copyFeedbackMs),
    );
    this.element.append(stamp, search.element, controls);
    mode.subscribe((current) => {
      this.element.classList.toggle(CLASS.toolbarInSource, current === "source");
    });
  }
}

/**
 * Creates Copy, and before it Copy as JSON or YAML where the language has another. They wrap
 * to a new row together.
 *
 * @param copyText - Returns the text Copy copies.
 * @param copyConverted - Copies the file in another language, or null.
 * @param feedbackMs - How long the buttons show the outcome, in milliseconds.
 * @returns The buttons, in a group.
 */
function createCopyButtons(
  copyText: () => string,
  copyConverted: ConvertedCopy | null,
  feedbackMs: number,
): HTMLElement {
  const group = createElement("span", CLASS.copyGroup);
  if (copyConverted) {
    const { name, getText, offBecause } = copyConverted;
    const button = new CopyButton({
      label: m.copyAs({ language: name }),
      action: ACTION.copyFileConverted,
      title: offBecause ?? m.copyFileAs({ language: name }),
      feedbackMs,
      getText,
    });
    button.disabled = offBecause !== null;
    group.appendChild(button.element);
  }
  group.appendChild(
    new CopyButton({
      label: m.copy(),
      action: ACTION.copy,
      title: m.copyTitle(),
      variant: "outline",
      feedbackMs,
      getText: copyText,
    }).element,
  );
  return group;
}

/**
 * Creates the switch between the formatted view and the source.
 *
 * @param mode - The view mode it switches and shows.
 * @returns The segmented control.
 */
function createViewSwitch(mode: Observable<ViewMode>): HTMLElement {
  const formatted = createButton({
    label: m.viewFormatted(),
    action: ACTION.viewFormatted,
    title: m.viewFormattedTitle(),
    onClick: () => {
      switchView(mode, "formatted");
    },
  });
  const source = createButton({
    label: m.viewSource(),
    action: ACTION.viewSource,
    title: m.viewSourceTitle(),
    onClick: () => {
      switchView(mode, "source");
    },
  });
  mode.subscribe((current) => {
    setPressed(formatted, current === "formatted");
    setPressed(source, current === "source");
  });
  const group = createElement("span", CLASS.segmented);
  group.setAttribute("role", "group");
  group.setAttribute("aria-label", m.viewSwitch());
  group.append(formatted, source);
  return group;
}

/**
 * Switches to another view with a cross-fade. Does nothing if that view is already shown.
 *
 * @param mode - The current view mode.
 * @param next - The view to show.
 */
function switchView(mode: Observable<ViewMode>, next: ViewMode): void {
  if (mode.value === next) return;
  withViewTransition(() => {
    mode.set(next);
  });
}

/**
 * Creates the buttons that fold the whole file to a depth: Collapse all, levels 1 to 5 and
 * Expand all, from shallow to deep.
 *
 * @param tree - The view they fold.
 * @returns The button group.
 */
function createFoldButtons(tree: Pick<TreeView, "showLevels">): HTMLElement {
  const group = createElement("span", [CLASS.buttonGroup, CLASS.formattedOnly]);
  group.setAttribute("role", "group");
  group.setAttribute("aria-label", m.foldToDepth());
  group.appendChild(
    createButton({
      label: m.collapseAll(),
      action: ACTION.collapseAll,
      icon: "collapseAll",
      iconOnly: true,
      onClick: () => {
        tree.showLevels(0);
      },
    }),
  );
  for (const level of LEVELS) {
    const description = m.unfoldLevels({ count: level });
    const button = createButton({
      label: String(level),
      action: levelAction(level),
      title: description,
      onClick: () => {
        tree.showLevels(level);
      },
    });
    button.setAttribute("aria-label", description);
    group.appendChild(button);
  }
  group.appendChild(
    createButton({
      label: m.expandAll(),
      action: ACTION.expandAll,
      icon: "expandAll",
      iconOnly: true,
      onClick: () => {
        tree.showLevels(Infinity);
      },
    }),
  );
  return group;
}

/**
 * Creates the button that switches line wrapping.
 *
 * @param wrap - Whether long lines wrap.
 * @returns The button.
 */
function createWrapButton(wrap: Observable<boolean>): HTMLButtonElement {
  const button = createButton({
    label: m.wrapLines(),
    action: ACTION.wrap,
    title: m.wrapLinesTitle(),
    icon: "wrap",
    iconOnly: true,
    onClick: () => {
      wrap.set(!wrap.value);
    },
  });
  wrap.subscribe((wrapping) => {
    setPressed(button, wrapping);
  });
  return button;
}

/**
 * Creates the button that hides long values behind their badge, or shows their start.
 *
 * @param hideLong - Whether long values show only their badge.
 * @returns The button.
 */
function createHideLongButton(hideLong: Observable<boolean>): HTMLButtonElement {
  const button = createButton({
    label: m.hideLongValues(),
    action: ACTION.hideLongValues,
    title: m.hideLongValuesTitle(),
    icon: "eyeOff",
    iconOnly: true,
    onClick: () => {
      hideLong.set(!hideLong.value);
    },
  });
  hideLong.subscribe((hiding) => {
    setPressed(button, hiding);
  });
  return button;
}

/**
 * Creates the button that leads to where the website of the response can be allowed.
 *
 * @param alwaysFormat - Leads there.
 * @returns The button.
 */
function createAlwaysFormatButton(alwaysFormat: () => void): HTMLButtonElement {
  return createButton({
    label: m.alwaysFormat(),
    action: ACTION.alwaysFormat,
    icon: "globe",
    title: m.alwaysFormatTitle(),
    iconOnly: true,
    onClick: alwaysFormat,
  });
}

/**
 * Creates the button that opens the file or response in the workspace.
 *
 * @param title - What it does, as its tooltip.
 * @param onClick - Opens it there.
 * @returns The button.
 */
function createOpenInTabsButton(title: string, onClick: () => void): HTMLButtonElement {
  return createButton({
    label: m.openInTabs(),
    action: ACTION.openInTabs,
    icon: "appWindow",
    title,
    iconOnly: true,
    onClick,
  });
}
