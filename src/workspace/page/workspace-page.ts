import type { OpenedFile } from "../../formats/core/language";
import { getLog } from "../../log/logging";
import { timed } from "../../log/timing";
import { m } from "../../paraglide/messages";
import type { ManyTabs, Settings } from "../../settings/settings";
import type { OpenRequest } from "../../shared/messages";
import { CLASS } from "../../view/classes";
import type { Component } from "../../view/component";
import { createElement } from "../../view/dom";
import { SearchHistory } from "../../view/search/search-history";
import { Viewer } from "../../view/viewer";
import { CompareView } from "../compare/compare-view";
import { changeComparison } from "../state/comparisons";
import { tabLabels } from "../state/labels";
import { activateTab, closeTab, openTab, replaceFile } from "../state/tabs";
import {
  type Comparison,
  comparisonOf,
  EMPTY_WORKSPACE,
  isAt,
  isTemporary,
  type Tab,
  tabById,
  type TabLocation,
  tabsAt,
  type Workspace,
} from "../state/workspace";
import {
  isPdfName,
  pickFiles,
  type PickedFile,
  type ReadFailure,
  type ReadResult,
  readUrl,
  tabLanguageOf,
} from "../storage/file-access";
import { compareWithCopy, type FileCopies, type StoredCopy } from "../storage/file-copies";
import { TabStrip } from "../tab-strip/tab-strip";
import { createDropOverlay, listenToDrops } from "./file-drops";
import { PageNotice } from "./page-notice";
import { languageOfTab, responseTabFor, sameResponse } from "./response-tabs";
import { TabFiles } from "./tab-files";
import {
  createComparisonProblem,
  createCopyNote,
  createLoading,
  createPdfNote,
  createProblem,
  createResponseNote,
  type ShownCopy,
  showsCopy,
} from "./tab-messages";
import { type TabContent, TabPanels } from "./tab-panels";
import { WorkspaceMenus } from "./workspace-menus";

/** The logger of the tabs of the workspace. */
const log = getLog("workspace", "tabs");

/**
 * Logs how the tabs changed: which opened and closed, which came to the front, and how many
 * tabs and groups there are now. Changes within a tab, such as a new name, are logged as one line.
 *
 * @param before - The tabs before.
 * @param after - The tabs after.
 * @param closed - The tabs that closed.
 */
function logChange(before: Workspace, after: Workspace, closed: readonly Tab[]): void {
  for (const tab of after.tabs) {
    if (!tabById(before, tab.id))
      log.info("Opened tab {name}", { name: tab.name, tab: tab.id, location: tab.location.kind });
  }
  for (const tab of closed) log.info("Closed tab {name}", { name: tab.name, tab: tab.id });
  if (before.activeId !== after.activeId) {
    const active = after.activeId === null ? undefined : tabById(after, after.activeId);
    log.debug("Brought tab {name} to the front", { name: active?.name ?? null, tab: after.activeId });
  }
  log.trace("The tabs changed", {
    tabs: after.tabs.length,
    pinned: after.tabs.filter(({ pinned }) => pinned).length,
    groups: after.groups.length,
    order: after.tabs.map(({ id }) => id),
  });
}

/**
 * The workspace: local files in tabs on one page.
 *
 * @remarks
 * It keeps the tabs (see `state/`), shows them in a {@link TabStrip}, and gives each tab a
 * {@link Viewer} the first time it comes to the front (see `tab-panels.ts`). Only the tab in
 * front is shown. Files are read again from where they are each time the workspace opens (see
 * `tab-files.ts`). A tab whose file can't be read says why and offers to choose the file again.
 *
 * A tab can also compare the files of two others (see `compare-view.ts`). It reads them as
 * their own tabs do, and compares them again whenever either shows other text.
 *
 * With stored copies on, it keeps the text of each file it shows (see `file-copies.ts`). A tab
 * whose file has other text than its copy, or can't be read, shows the copy and says why, so a
 * temporary file that was used again for another file never shows in its place unnoticed.
 *
 * Every change of the tabs is handed to `save`, which stores them.
 */
export class WorkspacePage implements Component {
  readonly element = createElement("div", CLASS.workspace);
  readonly #settings: Settings;
  readonly #save: (workspace: Workspace) => void;
  readonly #copies: FileCopies;
  readonly #files = new TabFiles();
  readonly #panels = new TabPanels();
  readonly #menus: WorkspaceMenus;
  readonly #strip: TabStrip;
  readonly #notice = new PageNotice();
  readonly #dropOverlay = createDropOverlay();
  /** Counts the reads of each tab, so a read that was overtaken by a newer one is dropped. */
  readonly #reads = new Map<string, number>();
  #workspace: Workspace = EMPTY_WORKSPACE;

  /**
   * Creates the workspace without tabs. Call {@link WorkspacePage.restore} to show the stored ones.
   *
   * @param settings - The settings every view uses.
   * @param save - Stores the tabs after each change.
   * @param copies - The stored copies of the files in tabs.
   */
  constructor(settings: Settings, save: (workspace: Workspace) => void, copies: FileCopies) {
    this.#settings = settings;
    this.#save = save;
    this.#copies = copies;
    this.#menus = new WorkspaceMenus({
      current: () => this.#workspace,
      change: (next) => {
        this.#change(next);
      },
      rename: (id) => {
        this.#strip.startRename(id);
      },
      renameGroup: (groupId) => {
        this.#strip.startGroupRename(groupId);
      },
      reload: (id) => {
        void this.#read(id, true, true);
      },
      pickFiles: () => {
        void pickFiles(m.openFilesTitle()).then((files) => this.addFiles(files));
      },
    });
    this.#strip = new TabStrip(this.#menus.stripActions());
    this.element.append(
      this.#strip.element,
      this.#panels.element,
      this.#notice.element,
      this.#dropOverlay,
      ...this.#menus.elements,
    );
    this.#strip.setManyTabs(settings.manyTabs);
    listenToDrops(this.#dropOverlay, (files) => {
      void this.addFiles(files);
    });
    new ResizeObserver(() => {
      document.documentElement.style.setProperty("--tab-strip-height", `${String(this.#strip.element.offsetHeight)}px`);
    }).observe(this.#strip.element);
  }

  /**
   * Shows the stored tabs and reads the file of the one in front.
   *
   * @param workspace - The stored workspace.
   */
  restore(workspace: Workspace): void {
    this.#update(workspace);
  }

  /**
   * Opens files in new tabs and brings the last one to the front. A file that is already open
   * in a tab brings that tab to the front instead. Files of other types are left out, with a notice.
   *
   * @param files - The files, as picked or dropped.
   * @returns A promise that settles once the tabs are open.
   */
  async addFiles(files: readonly PickedFile[]): Promise<void> {
    const rejected: string[] = [];
    const added: Tab[] = [];
    let last: string | undefined;
    for (const picked of files) {
      if (!tabLanguageOf(picked.name)) {
        rejected.push(picked.name);
        continue;
      }
      const open = picked.handle ? await this.#files.tabOfHandle(this.#workspace.tabs, picked.handle) : undefined;
      const tab = open ? undefined : await this.#files.tabFor(picked);
      if (tab) added.push(tab);
      last = open ?? tab?.id ?? last;
    }
    log.info("Opening {count} files, {added} in new tabs", {
      count: files.length,
      added: added.length,
      rejected,
      viaHandle: files.filter(({ handle }) => handle !== undefined).length,
    });
    this.#openTabs(added, last);
    if (rejected.length > 0) this.#notice.show(rejected.map((name) => m.notAFileType({ name })).join(" "));
  }

  /**
   * Opens files that were sent from their own browser tabs, and brings the last one to the front.
   *
   * @remarks
   * A file whose address is open in a tab with the same text brings that tab to the front. With
   * other text, such as from a temporary file that was used again for another file, it opens in
   * a new tab. A file that can't be read by its address, as in Firefox, opens from the text that
   * was sent and lasts until the page closes. So does a response, which is never asked for again.
   *
   * @param requests - The files.
   * @returns A promise that settles once the tabs are open.
   */
  async openRequests(requests: readonly OpenRequest[]): Promise<void> {
    const added: Tab[] = [];
    const unreadable: string[] = [];
    let last: string | undefined;
    for (const request of requests) {
      if (request.response) {
        const tab = responseTabFor(request);
        const open = tab && sameResponse([...this.#workspace.tabs, ...added], tab);
        if (!tab || request.text === undefined) unreadable.push(request.name);
        else if (!open) {
          this.#files.keepText(tab.id, request.text);
          added.push(tab);
        }
        last = open?.id ?? tab?.id ?? last;
        continue;
      }
      const result = await readUrl(request.url);
      const text = result.ok ? result.text : request.text;
      log.debug("Read {name} by its address: {isRead}", {
        name: request.name,
        isRead: result.ok,
        withText: request.text !== undefined,
      });
      if (text === undefined || !tabLanguageOf(request.name)) {
        unreadable.push(request.name);
        continue;
      }
      const open = this.#tabWithText(request.url, text) ?? added.find((tab) => isAt(tab, request.url))?.id;
      if (open !== undefined) {
        if (this.#panels.get(open)?.kind === "problem") void this.#read(open, false);
        last = open;
        continue;
      }
      const id = crypto.randomUUID();
      if (!result.ok) this.#files.keepText(id, text);
      const location: TabLocation = result.ok ? { kind: "url", url: request.url } : { kind: "session" };
      added.push({ id, name: request.name, location, pinned: false });
      last = id;
    }
    log.info("Took {count} files from their own tabs, {added} in new tabs", {
      count: requests.length,
      added: added.length,
    });
    if (unreadable.length > 0) log.warning("Could not open {unreadable}", { unreadable });
    this.#openTabs(added, last);
    if (unreadable.length > 0) this.#notice.show(unreadable.map((name) => m.fileUnreadableTitle({ name })).join(" "));
  }

  /**
   * Starts or stops keeping copies of the files in tabs. Starting keeps a copy of each file shown so far.
   *
   * @param on - Whether copies are kept.
   * @returns A promise that settles once the change is done.
   */
  async setKeepCopies(on: boolean): Promise<void> {
    if (on === this.#copies.enabled) return;
    log.info("Keeping copies of files: {on}", { on });
    await this.#copies.setEnabled(on);
    if (!on) return;
    for (const tab of this.#workspace.tabs) {
      const content = this.#panels.get(tab.id);
      if (content?.kind === "view" && content.copy === null) void this.#keepCopy(tab, content.text);
    }
  }

  /**
   * Sets what the tabs do when they don't fit in one row.
   *
   * @param mode - Shrink, scroll or wrap.
   */
  setManyTabs(mode: ManyTabs): void {
    this.#strip.setManyTabs(mode);
  }

  /**
   * Opens new tabs, then brings a tab to the front.
   *
   * @param added - The new tabs.
   * @param last - The id of the tab to bring to the front, if any.
   */
  #openTabs(added: readonly Tab[], last: string | undefined): void {
    let workspace = this.#workspace;
    for (const tab of added) workspace = openTab(workspace, tab, false);
    if (last !== undefined) workspace = activateTab(workspace, last);
    this.#update(workspace);
  }

  /**
   * Finds the tab of a file's address that shows the given text, or has not read its file yet.
   *
   * @param url - The file's address.
   * @param text - The text.
   * @returns The tab's id, or undefined if no such tab is open.
   */
  #tabWithText(url: string, text: string): string | undefined {
    return tabsAt(this.#workspace, url).find(({ id }) => {
      const content = this.#panels.get(id);
      return content?.kind !== "view" || content.text === text;
    })?.id;
  }

  /**
   * Changes the tabs as they are now.
   *
   * @param next - Returns the new state from the current one.
   */
  #change(next: (workspace: Workspace) => Workspace): void {
    this.#update(next(this.#workspace));
  }

  /**
   * Shows a new state of the tabs and stores it.
   *
   * @param next - The new state. Nothing happens when it is the current one.
   */
  #update(next: Workspace): void {
    if (next === this.#workspace) return;
    const closed = this.#workspace.tabs.filter((tab) => !tabById(next, tab.id));
    logChange(this.#workspace, next, closed);
    this.#workspace = next;
    for (const { id } of closed) {
      this.#panels.forget(id);
      this.#reads.delete(id);
    }
    this.#files.forget(closed, next.tabs);
    void this.#copies.forget(closed.map(({ id }) => id));
    this.#renderStrip();
    this.#show(next.activeId);
    for (const tab of next.tabs) {
      if (this.#panels.get(tab.id)?.kind === "compare") this.#compare(tab.id);
    }
    this.#save(next);
  }

  /** Draws the tabs again, with the marks of their files. */
  #renderStrip(): void {
    this.#strip.render(this.#workspace, this.#panels.marks());
  }

  /**
   * Brings a tab's content to the front, reading its file the first time.
   *
   * @param id - The tab's id, or null to show that no file is open.
   */
  #show(id: string | null): void {
    if (this.#panels.show(id) && id !== null) void this.#read(id, false);
    const tab = id === null ? undefined : tabById(this.#workspace, id);
    document.title = tab ? (tabLabels(this.#workspace.tabs).get(tab.id) ?? tab.name) : m.workspaceTitle();
  }

  /**
   * Reads a tab's file and shows it, or its stored copy, or why it can't be read.
   *
   * @remarks
   * When the file has other text than its stored copy, or can't be read, the tab shows the copy
   * and says why, unless the file is preferred and can be read. A file shown as it is becomes
   * the new copy. A comparison reads the files of its two tabs.
   *
   * @param id - The tab's id.
   * @param mayAsk - Whether the browser may ask for permission, which it only does right after a click.
   * @param preferFile - Whether the file is shown even when it differs from its copy, as after Reload from disk.
   * @returns A promise that settles once the tab shows the outcome.
   */
  async #read(id: string, mayAsk: boolean, preferFile = false): Promise<void> {
    const tab = tabById(this.#workspace, id);
    if (!tab) return;
    const comparison = comparisonOf(tab);
    if (comparison) {
      this.#readSides(id, comparison, mayAsk, preferFile);
      return;
    }
    const count = (this.#reads.get(id) ?? 0) + 1;
    this.#reads.set(id, count);
    if (!this.#panels.has(id)) this.#setContent(id, { kind: "loading", element: createLoading(tab.name) });
    const [result, copy] = await Promise.all([this.#files.read(tab, mayAsk), this.#copies.load(id)]);
    // A newer read of the tab, or closing it, overtook this one
    if (this.#reads.get(id) !== count || !tabById(this.#workspace, id)) return;
    this.#showRead(tab, result, copy, preferFile);
  }

  /**
   * Reads the files of a comparison's two tabs, where they were not read yet, and compares them.
   *
   * @param id - The id of the comparison's tab.
   * @param comparison - The comparison.
   * @param mayAsk - Whether the browser may ask for permission.
   * @param preferFile - Whether the files are read again even when their tabs show them.
   */
  #readSides(id: string, comparison: Comparison, mayAsk: boolean, preferFile: boolean): void {
    for (const side of [comparison.leftId, comparison.rightId]) {
      if (preferFile || !this.#panels.has(side)) void this.#read(side, mayAsk, preferFile);
    }
    this.#compare(id);
  }

  /**
   * Shows what a tab's file was read as: the file, its stored copy with a note, or why it can't be read.
   *
   * @param tab - The tab.
   * @param result - What reading the file gave.
   * @param copy - The stored copy of the file, if there is one.
   * @param preferFile - Whether the file is shown even when it differs from its copy.
   */
  #showRead(tab: Tab, result: ReadResult, copy: StoredCopy | undefined, preferFile: boolean): void {
    const status = compareWithCopy(preferFile && result.ok ? undefined : copy?.text, result);
    const properties = {
      name: tab.name,
      tab: tab.id,
      location: tab.location.kind,
      status,
      hasCopy: copy !== undefined,
    };
    if (result.ok) log.debug("Read {name}", { ...properties, characters: result.text.length });
    else log.warning("Could not read {name}: {reason}", { ...properties, reason: result.reason });
    if (result.ok && status === "file") {
      if (copy?.text !== result.text) void this.#keepCopy(tab, result.text);
      this.#showText(tab, result.text, null);
    } else if (copy && showsCopy(status)) {
      this.#showText(tab, copy.text, { status, savedAt: copy.savedAt });
    } else {
      this.#setContent(tab.id, this.#problemOf(tab, result.ok ? "unreadable" : result.reason));
    }
  }

  /**
   * Shows a text in a tab. When the tab already shows that text, only its note changes, so its
   * folding and scroll position stay.
   *
   * @param tab - The tab.
   * @param text - The text of its file, or of the file's stored copy.
   * @param copy - Why the text is the stored copy, or null if it is the file as it is.
   */
  #showText(tab: Tab, text: string, copy: ShownCopy | null): void {
    const current = this.#panels.get(tab.id);
    if (current?.kind !== "view" || current.text !== text) {
      this.#setContent(tab.id, this.#viewOf(tab, text, copy));
    } else if (current.copy?.status !== copy?.status) {
      this.#panels.setCopy(tab.id, copy, this.#createNote(tab, copy, current.viewer));
      this.#renderStrip();
    }
  }

  /**
   * Keeps a copy of the text of a tab's file, while the settings keep copies. A tab that lasts
   * only while the page is open keeps none.
   *
   * @param tab - The tab.
   * @param text - The text.
   * @returns A promise that settles once the copy is kept, or a notice says why it is not.
   */
  async #keepCopy(tab: Tab, text: string): Promise<void> {
    if (isTemporary(tab)) return;
    const result = await this.#copies.keep(tab.id, text);
    if (result === "no-room") this.#notice.show(m.copyNoRoom({ name: tab.name }));
    // The tab may have closed while its copy was written
    if (!tabById(this.#workspace, tab.id)) void this.#copies.forget([tab.id]);
  }

  /**
   * Returns the view of a text in a tab, with a note when it is the stored copy.
   *
   * @param tab - The tab.
   * @param text - The text of its file, or of the file's stored copy.
   * @param copy - Why the text is the stored copy, or null if it is the file as it is.
   * @returns The content, or why the file can't be shown if no language reads it.
   */
  #viewOf(tab: Tab, text: string, copy: ShownCopy | null): TabContent {
    const language = languageOfTab(tab);
    if (!language) return this.#problemOf(tab, "unreadable");
    const settings = this.#settings;
    const history =
      "url" in tab.location && settings.rememberSearches
        ? new SearchHistory(tab.location.url, settings.searchesPerFile)
        : null;
    const file = timed(log, "Read the file", () => language.read(text, tab.name, settings), {
      language: language.name,
      name: tab.name,
      characters: text.length,
    });
    const viewer = new Viewer(file, settings, history);
    viewer.setNotice(this.#createNote(tab, copy, viewer));
    return { kind: "view", viewer, file, text, copy };
  }

  /**
   * Shows how the files of a comparison differ once both are read, or why they can't be compared.
   *
   * @param id - The id of the comparison's tab.
   */
  #compare(id: string): void {
    const tab = tabById(this.#workspace, id);
    const comparison = comparisonOf(tab);
    if (!tab || !comparison) return;
    const sides = [comparison.leftId, comparison.rightId];
    const [left, right] = sides.map((side) => this.#panels.get(side));
    if (left?.kind === "view" && right?.kind === "view") {
      this.#showComparison(id, comparison, left.file, right.file);
      return;
    }
    const unreadable = sides.find((side) => this.#panels.get(side)?.kind === "problem");
    const side = unreadable === undefined ? undefined : tabById(this.#workspace, unreadable);
    if (side) this.#setContent(id, { kind: "message", element: this.#createComparisonProblem(tab, side) });
    else if (this.#panels.get(id)?.kind !== "loading") {
      this.#setContent(id, { kind: "loading", element: createLoading(tab.name) });
    }
  }

  /**
   * Shows how two read files differ. Does nothing when the tab already compares them under the
   * names their tabs have.
   *
   * @param id - The id of the comparison's tab.
   * @param comparison - The comparison.
   * @param left - The file of its left tab.
   * @param right - The file of its right tab.
   */
  #showComparison(id: string, comparison: Comparison, left: OpenedFile<object>, right: OpenedFile<object>): void {
    const labels = tabLabels(this.#workspace.tabs);
    const leftLabel = labels.get(comparison.leftId) ?? left.fileName;
    const rightLabel = labels.get(comparison.rightId) ?? right.fileName;
    const names = `${leftLabel}\n${rightLabel}`;
    const current = this.#panels.get(id);
    const isSame = current?.kind === "compare" && current.left === left && current.right === right;
    if (isSame && current.names === names) return;
    const started = performance.now();
    const viewer = new CompareView({
      left: { file: left, label: leftLabel },
      right: { file: right, label: rightLabel },
      layout: comparison.layout,
      text: comparison.text,
      settings: this.#settings,
      onChange: (change) => {
        this.#change((workspace) => changeComparison(workspace, id, change));
      },
    });
    this.#setContent(id, { kind: "compare", viewer, left, right, names });
    log.debug("Compared {left} with {right}", {
      left: left.fileName,
      right: right.fileName,
      tab: id,
      layout: comparison.layout,
      text: comparison.text,
      ms: Math.round(performance.now() - started),
    });
  }

  /**
   * Puts a tab's content in place of what it showed, and compares the files again in the
   * comparisons of the tab.
   *
   * @param id - The tab's id.
   * @param content - The content.
   */
  #setContent(id: string, content: TabContent): void {
    this.#panels.set(id, content);
    this.#renderStrip();
    if (comparisonOf(tabById(this.#workspace, id))) return;
    for (const tab of this.#workspace.tabs) {
      const comparison = comparisonOf(tab);
      const usesTab = comparison?.leftId === id || comparison?.rightId === id;
      if (usesTab && this.#panels.has(tab.id)) this.#compare(tab.id);
    }
  }

  /**
   * Lets the user choose the file of a tab again, such as after it moved.
   *
   * @param id - The tab's id.
   * @returns A promise that settles once the tab shows the chosen file.
   */
  async #chooseFile(id: string): Promise<void> {
    const [picked] = await pickFiles(m.openFilesTitle());
    if (!picked || !tabById(this.#workspace, id)) return;
    if (!tabLanguageOf(picked.name)) {
      this.#notice.show(m.notAFileType({ name: picked.name }));
      return;
    }
    const location = await this.#files.keep(id, picked);
    if (!location) return;
    this.#change((current) => replaceFile(current, id, picked.name, location));
    this.#panels.remove(id);
    await this.#read(id, false, true);
  }

  /**
   * Opens a tab's file as it is now in a new tab, next to the tab that shows its stored copy.
   *
   * @param id - The tab's id.
   */
  #openFileInNewTab(id: string): void {
    const tab = tabById(this.#workspace, id);
    if (!tab || isTemporary(tab)) return;
    const { name, location } = tab;
    this.#change((current) => openTab(current, { id: crypto.randomUUID(), name, location, pinned: false }));
  }

  /**
   * Returns what a tab shows when its file can't be read.
   *
   * @param tab - The tab.
   * @param reason - Why the file can't be read.
   * @returns The content.
   */
  #problemOf(tab: Tab, reason: ReadFailure): TabContent {
    const element = createProblem(tab.name, reason, {
      readAgain: () => {
        void this.#read(tab.id, true);
      },
      chooseFile: () => {
        void this.#chooseFile(tab.id);
      },
      close: () => {
        this.#change((current) => closeTab(current, tab.id));
      },
    });
    return { kind: "problem", element, reason };
  }

  /**
   * Creates the note over a view, if it needs one: that it shows the stored copy of a file, or
   * only the invoice in a PDF, or a response as it was.
   *
   * @param tab - The tab.
   * @param copy - Why the view shows the copy, or null if it shows the file as it is.
   * @param viewer - The view.
   * @returns The note, or null for none.
   */
  #createNote(tab: Tab, copy: ShownCopy | null, viewer: Viewer): HTMLElement | null {
    if (copy) return this.#createCopyNote(tab, copy, viewer);
    if (tab.location.kind === "response") return createResponseNote(tab.location);
    return isPdfName(tab.name) ? createPdfNote() : null;
  }

  /**
   * Creates the note over a view that shows the stored copy of a file.
   *
   * @param tab - The tab.
   * @param copy - Why the view shows the copy, and when it was stored.
   * @param viewer - The view, which the note is taken out of when the copy is kept.
   * @returns The note.
   */
  #createCopyNote(tab: Tab, copy: ShownCopy, viewer: Viewer): HTMLElement {
    return createCopyNote(tab.name, copy, {
      readAgain: () => {
        void this.#read(tab.id, true);
      },
      showFileNow: () => {
        void this.#read(tab.id, true, true);
      },
      openFileNowInNewTab: () => {
        this.#openFileInNewTab(tab.id);
      },
      chooseFile: () => {
        void this.#chooseFile(tab.id);
      },
      keepCopy: () => {
        viewer.setNotice(this.#createNote(tab, null, viewer));
      },
    });
  }

  /**
   * Creates what a comparison shows when the file of one of its tabs can't be read.
   *
   * @param tab - The comparison's tab.
   * @param side - The tab whose file can't be read.
   * @returns The element.
   */
  #createComparisonProblem(tab: Tab, side: Tab): HTMLElement {
    return createComparisonProblem(tabLabels(this.#workspace.tabs).get(side.id) ?? side.name, {
      showTab: () => {
        this.#change((current) => activateTab(current, side.id));
      },
      close: () => {
        this.#change((current) => closeTab(current, tab.id));
      },
    });
  }
}
