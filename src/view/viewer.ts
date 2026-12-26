import { m } from "../paraglide/messages";
import { Formatter } from "../formats/core/formatter";
import type { OpenedFile, ParseError } from "../formats/core/language";
import type { Checks } from "../formats/core/syntax";
import type { SearchHistory } from "./search/search-history";
import { DEFAULT_SETTINGS, type Settings } from "../settings/settings";
import { CLASS } from "./classes";
import { createErrorBanner } from "./components/error-banner";
import { createSumsHint, createSumsNote } from "./components/sums-note";
import { SearchBox } from "./search/search-box";
import { SourceView } from "./components/source-view";
import { StatusBar } from "./components/status-bar";
import { Toolbar } from "./components/toolbar";
import type { Component } from "./component";
import { createElement } from "./dom";
import { Observable } from "./observable";
import { StickyHeaders } from "./tree/sticky-headers";
import { TokenHint } from "./tree/token-hint";
import { TreeView } from "./tree/tree-view";
import { getLog } from "../log/logging";
import { timed } from "../log/timing";

/** The logger of the view of a file. */
const log = getLog("view");

/** Which view of the file is shown: the beautified tree or the unformatted source. */
export type ViewMode = "formatted" | "source";

/** Where a page was scrolled to, in pixels. */
interface ScrollPosition {
  /** How far the page is scrolled to the right. */
  readonly left: number;
  /** How far the page is scrolled down. */
  readonly top: number;
}

/**
 * The view of one file: its toolbar, the tree, the source, the status bar and what goes with them.
 *
 * @remarks
 * It creates the parts of the view, connects them through shared state (the view mode,
 * whether lines wrap and whether long values are hidden) and handles the keyboard shortcuts
 * that apply to the whole page.
 *
 * Several views can share a page, one of them in front. Only that one is shown, handles the
 * shortcuts and highlights its search hits, because the page has one set of highlights. A view
 * remembers where the page was scrolled when it goes to the background, and goes back there
 * when it comes to the front. A view starts in front.
 */
export class Viewer implements Component {
  readonly element = createElement("div", CLASS.view);
  /** Ends what the parts listen to outside the view, such as the window's scrolling. */
  readonly #lifetime = new AbortController();
  #isActive = true;
  #scroll: ScrollPosition = { left: 0, top: 0 };
  readonly #mode = new Observable<ViewMode>("formatted");
  readonly #wrap: Observable<boolean>;
  readonly #hideLong: Observable<boolean>;
  readonly #tree: TreeView;
  readonly #search: SearchBox<object>;
  readonly #toolbar: HTMLElement;
  #notice: HTMLElement | null = null;

  /**
   * Builds the view. Its owner puts its element into the page.
   *
   * @param file - The file to show.
   * @param settings - Limits for layout, search and copying.
   * @param history - Where the searches of the file are kept, or null to keep none.
   * @param openInTabs - Moves the file to the workspace, from a button in the toolbar. Null shows no such button.
   */
  constructor(
    file: OpenedFile<object>,
    settings: Settings = DEFAULT_SETTINGS,
    history: SearchHistory | null = null,
    openInTabs: (() => void) | null = null,
  ) {
    const started = performance.now();
    const { nodes, syntax } = file;
    const { signal } = this.#lifetime;
    const formatter = new Formatter(syntax, settings.copyIndent);
    this.#wrap = new Observable(settings.wrapLines);
    this.#hideLong = new Observable(settings.hideLongValues);
    const lineNumbers = timed(log, "Numbered the lines", () => formatter.lineNumbers(nodes), { name: file.fileName });
    this.#tree = timed(
      log,
      "Drew the tree",
      () =>
        new TreeView(nodes, {
          syntax,
          longValues: settings,
          hideLongValues: settings.hideLongValues,
          lineNumbers,
          signal,
        }),
      { name: file.fileName, entries: file.stats.entries },
    );
    timed(
      log,
      "Unfolded the file",
      () => {
        unfoldOnOpen(this.#tree, settings);
      },
      { name: file.fileName, openDepth: settings.openDepth },
    );
    this.#search = new SearchBox({ tree: this.#tree, nodes, settings, history, signal });
    const sourceView = timed(log, "Prepared the source view", () => new SourceView(file, settings), {
      name: file.fileName,
    });
    const statusBar = new StatusBar({
      tree: this.#tree,
      formatter,
      copyFeedbackMs: settings.copyFeedbackMs,
      copyIndent: settings.copyIndent,
      conversionOffBecause: conversionOffReason(file),
    });
    // Sums of a file that was only read in part would be wrong
    const checks = file.error
      ? null
      : timed(log, "Checked the sums", () => syntax.checkSums?.() ?? null, { name: file.fileName });
    this.#toolbar = this.#createToolbar(file, formatter, settings, checks, openInTabs);
    this.element.appendChild(this.#toolbar);
    if (file.error) this.element.appendChild(this.#createErrorBanner(file, file.error));
    if (checks) this.#addSumsNotes(checks);
    this.element.append(
      this.#tree.element,
      sourceView.element,
      statusBar.element,
      new TokenHint(this.#tree, signal).element,
    );
    this.#connect(sourceView);
    log.debug("Built the view of {name}", {
      name: file.fileName,
      entries: file.stats.entries,
      ms: Math.round(performance.now() - started),
    });
    document.addEventListener(
      "keydown",
      (event) => {
        if (this.#isActive) this.#onKeyDown(event);
      },
      { signal },
    );
  }

  /**
   * Whether the view is in front.
   *
   * @returns Whether it is.
   */
  get isActive(): boolean {
    return this.#isActive;
  }

  /**
   * Shows a note under the toolbar in place of an earlier one, such as that the view shows a
   * stored copy of the file.
   *
   * @param notice - The note, or null to show none.
   */
  setNotice(notice: HTMLElement | null): void {
    this.#notice?.remove();
    this.#notice = notice;
    if (notice) this.#toolbar.after(notice);
  }

  /** Brings the view to the front: shows it, scrolls back to where it was and highlights its hits. */
  activate(): void {
    if (this.#isActive || this.#lifetime.signal.aborted) return;
    this.#isActive = true;
    this.element.hidden = false;
    scrollTo({ ...this.#scroll, behavior: "instant" });
    this.#search.restoreHighlights();
  }

  /** Sends the view to the background: remembers where the page is scrolled and hides the view. */
  deactivate(): void {
    if (!this.#isActive) return;
    this.#isActive = false;
    this.#scroll = { left: scrollX, top: scrollY };
    this.#search.clearHighlights();
    this.element.hidden = true;
  }

  /** Closes the view: takes it out of the page and stops everything it listens to. */
  dispose(): void {
    this.deactivate();
    this.#lifetime.abort();
    this.element.remove();
  }

  /**
   * Creates the toolbar with what goes under it: the pinned tags and the marks of search hits.
   *
   * @param file - The file shown.
   * @param formatter - Formats the file's text for copying.
   * @param settings - Limits for layout and copying.
   * @param checks - What checking the sums of the file found, or null.
   * @param openInTabs - Moves the file to the workspace, or null to show no such button.
   * @returns The toolbar's element.
   */
  #createToolbar(
    file: OpenedFile<object>,
    formatter: Formatter<object>,
    settings: Settings,
    checks: Checks<object> | null,
    openInTabs: (() => void) | null,
  ): HTMLElement {
    const { nodes, syntax } = file;
    const { conversion } = syntax;
    const toolbar = new Toolbar({
      fileName: file.fileName,
      stats: file.stats,
      entryKind: syntax.entryKind,
      checks,
      search: this.#search,
      tree: this.#tree,
      mode: this.#mode,
      wrap: this.#wrap,
      hideLong: this.#hideLong,
      copyText: () => (this.#mode.value === "source" ? file.sourceText : formatter.formatAll(nodes)),
      copyFeedbackMs: settings.copyFeedbackMs,
      copyConverted: conversion
        ? {
            name: conversion.name,
            getText: () => conversion.convert(null, settings.copyIndent),
            offBecause: conversionOffReason(file),
          }
        : null,
      openInTabs,
    });
    if (settings.stickyHeaderLines > 0) {
      const headers = new StickyHeaders(this.#tree, toolbar.element, settings, this.#lifetime.signal);
      toolbar.element.appendChild(headers.element);
    }
    toolbar.element.appendChild(this.#search.marks.element);
    return toolbar.element;
  }

  /**
   * Creates the banner that reports an error in the file. Where reading stopped at the error,
   * the tree marks the place, and the banner jumps to it.
   *
   * @param file - The file.
   * @param error - Its error.
   * @returns The banner.
   */
  #createErrorBanner(file: OpenedFile<object>, error: ParseError): HTMLElement {
    const marker = file.stopsAtError && file.nodes.length > 0 ? this.#tree.markWhereReadingStopped(error) : null;
    const jump = marker
      ? (): void => {
          this.#mode.set("formatted");
          marker.scrollIntoView({ block: "center" });
        }
      : null;
    return createErrorBanner(file, error, jump);
  }

  /**
   * Adds the notes about the sums of the file: which are wrong, and which lines are unusual.
   *
   * @param checks - What checking the sums found.
   */
  #addSumsNotes(checks: Checks<object>): void {
    const goTo = (node: object): void => {
      this.#mode.set("formatted");
      this.#tree.goTo(node);
    };
    if (checks.findings.length > 0) this.element.appendChild(createSumsNote(checks, goTo));
    if (checks.hints.length > 0) this.element.appendChild(createSumsHint(checks.hints, goTo));
  }

  /**
   * Shows what the shared state chooses: the tree or the source, wrapped lines or not, and
   * long values or not.
   *
   * @param sourceView - The source of the file.
   */
  #connect(sourceView: SourceView): void {
    this.#mode.subscribe((mode) => {
      this.#tree.element.classList.toggle(CLASS.hidden, mode === "source");
      sourceView.setVisible(mode === "source");
    });
    this.#wrap.subscribe((wrap) => {
      this.element.classList.toggle(CLASS.noWrap, !wrap);
    });
    this.#hideLong.subscribe((hide, previous) => {
      if (hide === previous) return;
      this.#tree.setHideLongValues(hide);
      sourceView.setHideLongLines(hide);
      this.#search.refresh();
    });
  }

  /**
   * Handles the page-wide shortcuts: Escape clears the selection, and in the beautified
   * view Ctrl+F focuses the search box and F3 goes to the next or previous match.
   *
   * @param event - The key press.
   */
  #onKeyDown(event: KeyboardEvent): void {
    if (event.key === "Escape") this.#tree.selected.set(null);
    if (this.#mode.value !== "formatted") return;
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "f") {
      event.preventDefault();
      this.#search.focus();
    } else if (event.key === "F3") {
      event.preventDefault();
      this.#search.step(event.shiftKey ? -1 : 1);
    }
  }
}

/**
 * Unfolds a new tree as far as the settings say: to a depth, all of it, or as far as fits in
 * a number of lines.
 *
 * @param tree - The tree.
 * @param settings - How far files unfold, and the number of lines.
 */
function unfoldOnOpen(tree: TreeView, settings: Settings): void {
  const { openDepth } = settings;
  if (openDepth === "auto") tree.unfoldWithinBudget(settings.initialLineBudget);
  else tree.showLevels(openDepth === "all" ? Infinity : openDepth);
}

/**
 * Tells why a file can't be converted to another language: a broken file would fail to
 * convert, or be converted from a guess at what it meant.
 *
 * @param file - The file.
 * @returns The reason, or null if the file can be converted or its language converts to none.
 */
function conversionOffReason(file: OpenedFile<object>): string | null {
  const { conversion } = file.syntax;
  return conversion && file.error ? m.conversionOff({ language: conversion.name }) : null;
}
