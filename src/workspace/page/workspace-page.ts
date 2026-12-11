import type { OpenedFile } from "../../formats/core/language"
import { languageOf } from "../../formats/languages"
import { m } from "../../paraglide/messages"
import { getLocale } from "../../paraglide/runtime"
import { SearchHistory } from "../../view/search/search-history"
import type { ManyTabs, Settings } from "../../settings/settings"
import { CLASS } from "../../view/classes"
import type { Component } from "../../view/component"
import { Menu, type MenuEntry, type MenuPlace } from "../../view/components/menu"
import { createButton, createElement } from "../../view/dom"
import { createIcon } from "../../view/icons"
import { Viewer } from "../../view/viewer"
import {
  droppedFiles,
  type FileHandle,
  pickFiles,
  type PickedFile,
  readBlob,
  type ReadFailure,
  readHandle,
  type ReadResult,
  readUrl,
} from "../storage/file-access"
import { type ComparisonChange, CompareView } from "../compare/compare-view"
import { compareWithCopy, type CopyStatus, type FileCopies } from "../storage/file-copies"
import { forgetHandles, loadHandle, saveHandle } from "../storage/handle-store"
import { type OpenRequest, STANDALONE_HASH } from "../../shared/messages"
import { changeComparison, openComparison } from "../state/comparisons"
import {
  addToGroup,
  closeGroup,
  createGroup,
  moveGroup,
  nextGroupNumber,
  removeFromGroup,
  renameGroup,
  setGroupCollapsed,
  setGroupColor,
  setGroupPinned,
  ungroup,
} from "../state/groups"
import { tabLabels } from "../state/labels"
import {
  activateTab,
  closeOtherTabs,
  closeTab,
  closeTabsToTheRight,
  moveTab,
  openTab,
  renameTab,
  replaceFile,
  setPinned,
} from "../state/tabs"
import {
  comparisonOf,
  EMPTY_WORKSPACE,
  GROUP_COLORS,
  groupById,
  type GroupColor,
  type Tab,
  tabById,
  type TabLocation,
  tabsAt,
  type Workspace,
} from "../state/workspace"
import { type TabMark, tabElementId, tabPanelId, TabStrip } from "../tab-strip/tab-strip"

/** Why a tab shows the stored copy of its file, and when the copy was stored. */
interface ShownCopy {
  readonly status: Extract<CopyStatus, "changed" | "gone" | "locked">
  readonly savedAt: number
}

/**
 * What a tab shows: its file or the file's stored copy, how two files differ, a note that the
 * file is being read, why it can't be read, or why two files can't be compared.
 */
type TabContent =
  | {
      readonly kind: "view"
      readonly viewer: Viewer
      readonly file: OpenedFile<object>
      readonly text: string
      readonly copy: ShownCopy | null
    }
  | {
      readonly kind: "compare"
      readonly viewer: CompareView
      readonly left: OpenedFile<object>
      readonly right: OpenedFile<object>
      /** The names of the tabs of both files, when they were compared. */
      readonly names: string
    }
  | { readonly kind: "loading"; readonly element: HTMLElement }
  | { readonly kind: "problem"; readonly element: HTMLElement; readonly reason: ReadFailure }
  | { readonly kind: "message"; readonly element: HTMLElement }

/** How long a notice stays, in milliseconds. */
const NOTICE_MS = 6000

/** Returns what each colour of a group is called. */
const COLOR_LABELS: Readonly<Record<GroupColor, () => string>> = {
  blue: m.colorBlue,
  red: m.colorRed,
  yellow: m.colorYellow,
  green: m.colorGreen,
  pink: m.colorPink,
  purple: m.colorPurple,
  cyan: m.colorCyan,
  grey: m.colorGrey,
}

/**
 * The workspace: local files in tabs on one page.
 *
 * @remarks
 * It keeps the tabs (see `state.ts`), shows them in a {@link TabStrip}, and gives each tab a
 * {@link Viewer} the first time it comes to the front. Only the tab in front is shown. Files are
 * read again from where they are each time the workspace opens: by their address, by the handle
 * the browser gave for a picked or dropped file, or, where neither works, from the file picked
 * or the text sent in this session. A tab whose file can't be read says why and offers to choose the file again.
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
  readonly element = createElement("div", CLASS.workspace)
  readonly #settings: Settings
  readonly #save: (workspace: Workspace) => void
  readonly #copies: FileCopies
  readonly #strip: TabStrip
  readonly #menu = new Menu(m.tabMenu())
  readonly #groupMenu = new Menu(m.groupMenu())
  readonly #compareMenu = new Menu(m.compareMenu())
  readonly #panels = createElement("div", CLASS.tabPanels)
  readonly #empty = createEmptyState()
  readonly #notice = createElement("div", CLASS.workspaceNotice)
  readonly #dropOverlay = createElement("div", CLASS.dropOverlay)
  readonly #contents = new Map<string, TabContent>()
  /** Counts the reads of each tab, so a read that was overtaken by a newer one is dropped. */
  readonly #reads = new Map<string, number>()
  readonly #handles = new Map<string, FileHandle>()
  /** The files of tabs that last only while the page is open, or their text where it was sent. */
  readonly #sessionFiles = new Map<string, File | string>()
  #workspace: Workspace = EMPTY_WORKSPACE
  #shownId: string | null = null
  #noticeTimer: ReturnType<typeof setTimeout> | undefined

  /**
   * Creates the workspace without tabs. Call {@link WorkspacePage.restore} to show the stored ones.
   *
   * @param settings - The settings every view uses.
   * @param save - Stores the tabs after each change.
   * @param copies - The stored copies of the files in tabs.
   */
  constructor(settings: Settings, save: (workspace: Workspace) => void, copies: FileCopies) {
    this.#settings = settings
    this.#save = save
    this.#copies = copies
    this.#strip = new TabStrip({
      activate: (id) => {
        this.#update(activateTab(this.#workspace, id))
      },
      close: (id) => {
        this.#update(closeTab(this.#workspace, id))
      },
      move: (id, index) => {
        this.#update(moveTab(this.#workspace, id, index))
      },
      rename: (id, label) => {
        this.#update(renameTab(this.#workspace, id, label))
      },
      openMenu: (id, place) => {
        this.#openMenu(id, place)
      },
      add: () => {
        void pickFiles(m.openFilesTitle()).then((files) => this.addFiles(files))
      },
      toggleGroup: (groupId) => {
        const group = groupById(this.#workspace, groupId)
        if (group) this.#update(setGroupCollapsed(this.#workspace, groupId, !group.collapsed))
      },
      renameGroup: (groupId, name) => {
        this.#update(renameGroup(this.#workspace, groupId, name))
      },
      openGroupMenu: (groupId, place) => {
        this.#openGroupMenu(groupId, place)
      },
      addToGroup: (tabId, groupId) => {
        this.#update(addToGroup(this.#workspace, tabId, groupId))
      },
      moveGroup: (groupId, index) => {
        this.#update(moveGroup(this.#workspace, groupId, index))
      },
    })
    this.#notice.setAttribute("role", "status")
    this.#notice.hidden = true
    this.#dropOverlay.append(createIcon("plus"), createElement("span", undefined, m.dropFilesHere()))
    this.#dropOverlay.hidden = true
    this.#panels.appendChild(this.#empty)
    this.element.append(
      this.#strip.element,
      this.#panels,
      this.#notice,
      this.#dropOverlay,
      this.#menu.element,
      this.#groupMenu.element,
      this.#compareMenu.element,
    )
    this.#strip.setManyTabs(settings.manyTabs)
    this.#listenToDrops()
    new ResizeObserver(() => {
      document.documentElement.style.setProperty("--tab-strip-height", `${String(this.#strip.element.offsetHeight)}px`)
    }).observe(this.#strip.element)
  }

  /**
   * Shows the stored tabs and reads the file of the one in front.
   *
   * @param workspace - The stored workspace.
   */
  restore(workspace: Workspace): void {
    this.#update(workspace)
  }

  /**
   * Opens files in new tabs and brings the last one to the front. A file that is already open
   * in a tab brings that tab to the front instead. Files of other types are left out, with a notice.
   *
   * @param files - The files, as picked or dropped.
   * @returns A promise that settles once the tabs are open.
   */
  async addFiles(files: readonly PickedFile[]): Promise<void> {
    const rejected: string[] = []
    const added: Tab[] = []
    let last: string | undefined
    for (const picked of files) {
      if (!languageOf(picked.name)) {
        rejected.push(picked.name)
        continue
      }
      const open = picked.handle ? await this.#tabOfHandle(picked.handle) : undefined
      const tab = open ? undefined : await this.#tabFor(picked)
      if (tab) added.push(tab)
      last = open ?? tab?.id ?? last
    }
    let workspace = this.#workspace
    for (const tab of added) workspace = openTab(workspace, tab, false)
    if (last !== undefined) workspace = activateTab(workspace, last)
    this.#update(workspace)
    if (rejected.length > 0) this.#notify(rejected.map((name) => m.notAFileType({ name })).join(" "))
  }

  /**
   * Opens files that were sent from their own browser tabs, and brings the last one to the front.
   *
   * @remarks
   * A file whose address is open in a tab with the same text brings that tab to the front. With
   * other text, such as from a temporary file that was used again for another file, it opens in
   * a new tab. A file that can't be read by its address, as in Firefox, opens from the text that
   * was sent and lasts until the page closes.
   *
   * @param requests - The files.
   * @returns A promise that settles once the tabs are open.
   */
  async openRequests(requests: readonly OpenRequest[]): Promise<void> {
    const added: Tab[] = []
    const unreadable: string[] = []
    let last: string | undefined
    for (const request of requests) {
      const result = await readUrl(request.url)
      const text = result.ok ? result.text : request.text
      if (text === undefined || !languageOf(request.name)) {
        unreadable.push(request.name)
        continue
      }
      const open =
        this.#tabWithText(request.url, text) ??
        added.find(({ location }) => location.kind === "url" && location.url === request.url)?.id
      if (open !== undefined) {
        if (this.#contents.get(open)?.kind === "problem") void this.#read(open, false)
        last = open
        continue
      }
      const id = crypto.randomUUID()
      if (!result.ok) this.#sessionFiles.set(id, text)
      const location: TabLocation = result.ok ? { kind: "url", url: request.url } : { kind: "session" }
      added.push({ id, name: request.name, location, pinned: false })
      last = id
    }
    let workspace = this.#workspace
    for (const tab of added) workspace = openTab(workspace, tab, false)
    if (last !== undefined) workspace = activateTab(workspace, last)
    this.#update(workspace)
    if (unreadable.length > 0) this.#notify(unreadable.map((name) => m.fileUnreadableTitle({ name })).join(" "))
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
      const content = this.#contents.get(id)
      return content?.kind !== "view" || content.text === text
    })?.id
  }

  /**
   * Shows a new state of the tabs and stores it.
   *
   * @param next - The new state. Nothing happens when it is the current one.
   */
  #update(next: Workspace): void {
    if (next === this.#workspace) return
    const closed = this.#workspace.tabs.filter((tab) => !tabById(next, tab.id))
    this.#workspace = next
    for (const tab of closed) this.#forget(tab.id)
    void this.#copies.forget(closed.map(({ id }) => id))
    if (closed.some((tab) => tab.location.kind === "handle")) {
      const kept = new Set(next.tabs.flatMap(({ location }) => (location.kind === "handle" ? [location.key] : [])))
      void forgetHandles((key) => kept.has(key))
    }
    this.#renderStrip()
    this.#show(next.activeId)
    for (const tab of next.tabs) {
      if (this.#contents.get(tab.id)?.kind === "compare") this.#compare(tab.id)
    }
    this.#save(next)
  }

  /** Draws the tabs again, with the marks of their files. */
  #renderStrip(): void {
    const marks = new Map<string, TabMark>()
    for (const [id, content] of this.#contents) {
      if (content.kind === "loading") marks.set(id, "loading")
      else if (content.kind === "problem") marks.set(id, content.reason)
      else if (content.kind === "view" && content.copy) marks.set(id, "stored-copy")
    }
    this.#strip.render(this.#workspace, marks)
  }

  /**
   * Brings a tab's content to the front, reading its file the first time.
   *
   * @param id - The tab's id, or null to show that no file is open.
   */
  #show(id: string | null): void {
    if (id !== this.#shownId) {
      const previous = this.#shownId === null ? undefined : this.#contents.get(this.#shownId)
      if (previous && "viewer" in previous) previous.viewer.deactivate()
      else if (previous) previous.element.hidden = true
      this.#shownId = id
      const content = id === null ? undefined : this.#contents.get(id)
      if (content && "viewer" in content) content.viewer.activate()
      else if (content) this.#showMessage(content.element)
      else if (id !== null) void this.#read(id, false)
    }
    this.#empty.hidden = id !== null
    const tab = id === null ? undefined : tabById(this.#workspace, id)
    document.title = tab ? (tabLabels(this.#workspace.tabs).get(tab.id) ?? tab.name) : m.workspaceTitle()
  }

  /**
   * Reads a tab's file and shows it, or its stored copy, or why it can't be read.
   *
   * @remarks
   * When the file has other text than its stored copy, or can't be read, the tab shows the copy
   * and says why, unless the file is preferred and can be read. A file shown as it is becomes
   * the new copy.
   *
   * @param id - The tab's id.
   * @param mayAsk - Whether the browser may ask for permission, which it only does right after a click.
   * @param preferFile - Whether the file is shown even when it differs from its copy, as after Reload from disk.
   * @returns A promise that settles once the tab shows the outcome.
   */
  async #read(id: string, mayAsk: boolean, preferFile = false): Promise<void> {
    const tab = tabById(this.#workspace, id)
    if (!tab) return
    const comparison = comparisonOf(tab)
    if (comparison) {
      for (const side of [comparison.leftId, comparison.rightId]) {
        if (preferFile || !this.#contents.has(side)) void this.#read(side, mayAsk, preferFile)
      }
      this.#compare(id)
      return
    }
    const count = (this.#reads.get(id) ?? 0) + 1
    this.#reads.set(id, count)
    if (!this.#contents.has(id)) this.#setContent(id, { kind: "loading", element: createLoading(tab) })
    const [result, copy] = await Promise.all([this.#readFile(tab, mayAsk), this.#copies.load(id)])
    if (this.#reads.get(id) !== count || !tabById(this.#workspace, id)) return
    const status = compareWithCopy(preferFile && result.ok ? undefined : copy?.text, result)
    if (result.ok && status === "file") {
      if (copy?.text !== result.text) void this.#keepCopy(tab, result.text)
      this.#showText(tab, result.text, null)
    } else if (copy && showsCopy(status)) {
      this.#showText(tab, copy.text, { status, savedAt: copy.savedAt })
    } else {
      const reason = result.ok ? "unreadable" : result.reason
      this.#setContent(id, { kind: "problem", element: this.#createProblem(tab, reason), reason })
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
    const current = this.#contents.get(tab.id)
    if (current?.kind !== "view" || current.text !== text) {
      this.#setContent(tab.id, this.#viewOf(tab, text, copy))
      return
    }
    if (current.copy?.status === copy?.status) return
    current.viewer.setNotice(copy && this.#createCopyNote(tab, copy, current.viewer))
    this.#contents.set(tab.id, { ...current, copy })
    this.#renderStrip()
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
    if (tab.location.kind === "session") return
    const result = await this.#copies.keep(tab.id, text)
    if (result === "no-room") this.#notify(m.copyNoRoom({ name: tab.name }))
    // The tab may have closed while its copy was written
    if (!tabById(this.#workspace, tab.id)) void this.#copies.forget([tab.id])
  }

  /**
   * Starts or stops keeping copies of the files in tabs. Starting keeps a copy of each file shown so far.
   *
   * @param on - Whether copies are kept.
   * @returns A promise that settles once the change is done.
   */
  async setKeepCopies(on: boolean): Promise<void> {
    if (on === this.#copies.enabled) return
    await this.#copies.setEnabled(on)
    if (!on) return
    for (const tab of this.#workspace.tabs) {
      const content = this.#contents.get(tab.id)
      if (content?.kind === "view" && content.copy === null) void this.#keepCopy(tab, content.text)
    }
  }

  /**
   * Sets what the tabs do when they don't fit in one row.
   *
   * @param mode - Shrink, scroll or wrap.
   */
  setManyTabs(mode: ManyTabs): void {
    this.#strip.setManyTabs(mode)
  }

  /**
   * Reads the file of a tab from where it is.
   *
   * @param tab - The tab.
   * @param mayAsk - Whether the browser may ask for permission.
   * @returns The text of the file, or why it could not be read.
   */
  async #readFile(tab: Tab, mayAsk: boolean): Promise<ReadResult> {
    const { location } = tab
    if (location.kind === "compare") return { ok: false, reason: "unreadable" }
    if (location.kind === "url") return readUrl(location.url)
    if (location.kind === "session") {
      const file = this.#sessionFiles.get(tab.id)
      if (typeof file === "string") return { ok: true, text: file }
      return file ? readBlob(file) : { ok: false, reason: "unreadable" }
    }
    const handle = this.#handles.get(tab.id) ?? (await loadHandle(location.key))
    if (!handle) return { ok: false, reason: "unreadable" }
    this.#handles.set(tab.id, handle)
    return readHandle(handle, mayAsk)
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
    const language = languageOf(tab.name)
    if (!language) return { kind: "problem", element: this.#createProblem(tab, "unreadable"), reason: "unreadable" }
    const settings = this.#settings
    const history =
      tab.location.kind === "url" && settings.rememberSearches
        ? new SearchHistory(tab.location.url, settings.searchesPerFile)
        : null
    const file = language.read(text, tab.name, settings)
    const viewer = new Viewer(file, settings, history)
    if (copy) viewer.setNotice(this.#createCopyNote(tab, copy, viewer))
    return { kind: "view", viewer, file, text, copy }
  }

  /**
   * Shows how the files of a comparison differ once both are read, or why they can't be
   * compared. Does nothing when it already compares the files its tabs show, under their names.
   *
   * @param id - The id of the comparison's tab.
   */
  #compare(id: string): void {
    const tab = tabById(this.#workspace, id)
    const comparison = comparisonOf(tab)
    if (!tab || !comparison) return
    const { leftId, rightId } = comparison
    const [left, right] = [this.#contents.get(leftId), this.#contents.get(rightId)]
    const current = this.#contents.get(id)
    if (left?.kind === "view" && right?.kind === "view") {
      const labels = tabLabels(this.#workspace.tabs)
      const leftLabel = labels.get(leftId) ?? left.file.fileName
      const rightLabel = labels.get(rightId) ?? right.file.fileName
      const names = `${leftLabel}\n${rightLabel}`
      const isSame = current?.kind === "compare" && current.left === left.file && current.right === right.file
      if (isSame && current.names === names) return
      const viewer = new CompareView({
        left: { file: left.file, label: leftLabel },
        right: { file: right.file, label: rightLabel },
        layout: comparison.layout,
        text: comparison.text,
        settings: this.#settings,
        onChange: (change) => {
          this.#changeComparison(id, change)
        },
      })
      this.#setContent(id, { kind: "compare", viewer, left: left.file, right: right.file, names })
      return
    }
    const unreadable = [leftId, rightId].find((side) => this.#contents.get(side)?.kind === "problem")
    const side = unreadable === undefined ? undefined : tabById(this.#workspace, unreadable)
    if (side) this.#setContent(id, { kind: "message", element: this.#createComparisonProblem(tab, side) })
    else if (current?.kind !== "loading") this.#setContent(id, { kind: "loading", element: createLoading(tab) })
  }

  /**
   * Keeps what the user changed about a comparison. Swapped files are compared again.
   *
   * @param id - The id of the comparison's tab.
   * @param change - What changed.
   */
  #changeComparison(id: string, change: ComparisonChange): void {
    this.#update(changeComparison(this.#workspace, id, change))
  }

  /**
   * Puts a tab's content in place of what it showed, in front if the tab is.
   *
   * @param id - The tab's id.
   * @param content - The content.
   */
  #setContent(id: string, content: TabContent): void {
    this.#removeContent(id)
    this.#contents.set(id, content)
    const viewer = "viewer" in content ? content.viewer : undefined
    const element = "viewer" in content ? content.viewer.element : content.element
    element.id = tabPanelId(id)
    element.setAttribute("role", "tabpanel")
    element.setAttribute("aria-labelledby", tabElementId(id))
    this.#panels.appendChild(element)
    const isShown = id === this.#shownId
    if (viewer && !isShown) viewer.deactivate()
    else if (viewer) scrollTo({ top: 0, left: 0, behavior: "instant" })
    else if (isShown) this.#showMessage(element)
    else element.hidden = true
    this.#renderStrip()
    if (!comparisonOf(tabById(this.#workspace, id))) this.#compareAgain(id)
  }

  /**
   * Compares the files again in the comparisons of a tab that shows other content now.
   *
   * @param id - The tab's id.
   */
  #compareAgain(id: string): void {
    for (const tab of this.#workspace.tabs) {
      const comparison = comparisonOf(tab)
      const usesTab = comparison?.leftId === id || comparison?.rightId === id
      if (usesTab && this.#contents.has(tab.id)) this.#compare(tab.id)
    }
  }

  /**
   * Shows what a tab shows in place of its file, at the top of the page.
   *
   * @param element - The note that the file is being read, or why it can't be.
   */
  #showMessage(element: HTMLElement): void {
    element.hidden = false
    scrollTo({ top: 0, left: 0, behavior: "instant" })
  }

  /**
   * Takes a tab's content out of the page.
   *
   * @param id - The tab's id.
   */
  #removeContent(id: string): void {
    const content = this.#contents.get(id)
    if (content && "viewer" in content) content.viewer.dispose()
    else content?.element.remove()
    this.#contents.delete(id)
  }

  /**
   * Forgets everything about a closed tab.
   *
   * @param id - The tab's id.
   */
  #forget(id: string): void {
    this.#removeContent(id)
    this.#reads.delete(id)
    this.#handles.delete(id)
    this.#sessionFiles.delete(id)
    if (this.#shownId === id) this.#shownId = null
  }

  /**
   * Makes a new tab for a file, keeping its handle where the browser gives one.
   *
   * @param picked - The file.
   * @returns The tab, or undefined if the file could not be kept.
   */
  async #tabFor(picked: PickedFile): Promise<Tab | undefined> {
    const id = crypto.randomUUID()
    const location = await this.#keep(id, picked)
    return location ? { id, name: picked.name, location, pinned: false } : undefined
  }

  /**
   * Keeps what is needed to read a file again: its handle, or else the file for this session.
   *
   * @param id - The tab the file is for.
   * @param picked - The file.
   * @returns Where the tab reads it from, or undefined if it could not be kept.
   */
  async #keep(id: string, picked: PickedFile): Promise<TabLocation | undefined> {
    if (picked.handle) {
      try {
        await saveHandle(id, picked.handle)
        this.#handles.set(id, picked.handle)
        return { kind: "handle", key: id }
      } catch {
        // The browser can't keep the handle, so the file lasts for this session
      }
    }
    const file = picked.file ?? (await picked.handle?.getFile().catch(() => undefined))
    if (!file) return undefined
    this.#sessionFiles.set(id, file)
    return { kind: "session" }
  }

  /**
   * Finds the tab that shows the file of a handle.
   *
   * @param handle - The handle.
   * @returns The tab's id, or undefined if no tab shows the file.
   */
  async #tabOfHandle(handle: FileHandle): Promise<string | undefined> {
    for (const tab of this.#workspace.tabs) {
      if (tab.location.kind !== "handle") continue
      const known = this.#handles.get(tab.id) ?? (await loadHandle(tab.location.key))
      if (known && (await known.isSameEntry(handle).catch(() => false))) return tab.id
    }
    return undefined
  }

  /**
   * Lets the user choose the file of a tab again, such as after it moved.
   *
   * @param id - The tab's id.
   * @returns A promise that settles once the tab shows the chosen file.
   */
  async #chooseFile(id: string): Promise<void> {
    const [picked] = await pickFiles(m.openFilesTitle())
    if (!picked || !tabById(this.#workspace, id)) return
    if (!languageOf(picked.name)) {
      this.#notify(m.notAFileType({ name: picked.name }))
      return
    }
    const location = await this.#keep(id, picked)
    if (!location) return
    this.#update(replaceFile(this.#workspace, id, picked.name, location))
    this.#removeContent(id)
    await this.#read(id, false, true)
  }

  /**
   * Opens the menu of a tab.
   *
   * @param id - The tab's id.
   * @param place - Where the menu opens.
   */
  #openMenu(id: string, place: MenuPlace): void {
    const tab = tabById(this.#workspace, id)
    if (!tab) return
    const index = this.#workspace.tabs.indexOf(tab)
    const hasOthers = this.#workspace.tabs.some((other) => other !== tab && !other.pinned)
    const hasRight = this.#workspace.tabs.slice(index + 1).some((other) => !other.pinned)
    const isComparison = comparisonOf(tab) !== undefined
    this.#menu.open(
      [
        {
          label: tab.pinned ? m.unpinTab() : m.pinTab(),
          action: tab.pinned ? "unpin-tab" : "pin-tab",
          icon: "pin",
          onSelect: () => {
            this.#update(setPinned(this.#workspace, id, !tab.pinned))
          },
        },
        {
          label: m.renameTab(),
          action: "rename-tab",
          onSelect: () => {
            this.#strip.startRename(id)
          },
        },
        {
          label: m.reloadTab(),
          action: "reload-tab",
          icon: "reset",
          onSelect: () => {
            void this.#read(id, true, true)
          },
        },
        ...(tab.location.kind === "url" ? [this.#ownTabEntry(tab.location.url)] : []),
        ...(isComparison ? [] : [this.#compareEntry(tab, place)]),
        "separator",
        ...this.#groupEntries(tab, place),
        "separator",
        {
          label: m.closeTab(),
          action: "close-tab",
          icon: "close",
          onSelect: () => {
            this.#update(closeTab(this.#workspace, id))
          },
        },
        {
          label: m.closeOtherTabs(),
          action: "close-other-tabs",
          disabled: !hasOthers,
          onSelect: () => {
            this.#update(closeOtherTabs(this.#workspace, id))
          },
        },
        {
          label: m.closeTabsToTheRight(),
          action: "close-tabs-to-the-right",
          disabled: !hasRight,
          onSelect: () => {
            this.#update(closeTabsToTheRight(this.#workspace, id))
          },
        },
      ],
      place,
    )
  }

  /**
   * Returns the entry of a tab's menu that compares its file with the file of another tab, which
   * a second menu offers.
   *
   * @param tab - The tab.
   * @param place - Where the tab's menu opened, where the second menu opens too.
   * @returns The entry.
   */
  #compareEntry(tab: Tab, place: MenuPlace): MenuEntry {
    const others = this.#workspace.tabs.filter((other) => other !== tab && !comparisonOf(other))
    return {
      label: m.compareWith(),
      action: "compare-with",
      icon: "compare",
      disabled: others.length === 0,
      onSelect: () => {
        const labels = tabLabels(this.#workspace.tabs)
        this.#compareMenu.open(
          others.map((other): MenuEntry => ({
            label: labels.get(other.id) ?? other.name,
            action: "compare-with-tab",
            onSelect: () => {
              this.#update(openComparison(this.#workspace, crypto.randomUUID(), tab.id, other.id))
            },
          })),
          place,
        )
      },
    }
  }

  /**
   * Returns the entries of a tab's menu that put it in a group, take it out, or open its group's menu.
   *
   * @param tab - The tab.
   * @param place - Where the tab's menu opened, where the group's menu opens too.
   * @returns The entries.
   */
  #groupEntries(tab: Tab, place: MenuPlace): MenuEntry[] {
    const group = tab.groupId === undefined ? undefined : groupById(this.#workspace, tab.groupId)
    const entries: MenuEntry[] = [
      {
        label: m.addToNewGroup(),
        action: "add-to-new-group",
        onSelect: () => {
          const groupId = crypto.randomUUID()
          const name = m.newGroupName({ number: nextGroupNumber(this.#workspace) })
          this.#update(createGroup(this.#workspace, tab.id, groupId, name))
          this.#strip.startGroupRename(groupId)
        },
      },
      ...this.#workspace.groups
        .filter((other) => other !== group)
        .map((other): MenuEntry => ({
          label: m.addToGroup({ group: other.name }),
          action: "add-to-group",
          swatch: other.color,
          onSelect: () => {
            this.#update(addToGroup(this.#workspace, tab.id, other.id))
          },
        })),
    ]
    if (!group) return entries
    return [
      ...entries,
      {
        label: m.removeFromGroup(),
        action: "remove-from-group",
        onSelect: () => {
          this.#update(removeFromGroup(this.#workspace, tab.id))
        },
      },
      {
        label: m.groupSettings({ group: group.name }),
        action: "group-menu",
        swatch: group.color,
        onSelect: () => {
          this.#openGroupMenu(group.id, place)
        },
      },
    ]
  }

  /**
   * Opens the menu of a group.
   *
   * @param groupId - The group's id.
   * @param place - Where the menu opens.
   */
  #openGroupMenu(groupId: string, place: MenuPlace): void {
    const group = groupById(this.#workspace, groupId)
    if (!group) return
    const change = (next: (workspace: Workspace) => Workspace) => (): void => {
      this.#update(next(this.#workspace))
    }
    const cantCollapse = !group.collapsed && setGroupCollapsed(this.#workspace, groupId, true) === this.#workspace
    this.#groupMenu.open(
      [
        {
          label: m.renameGroup(),
          action: "rename-group",
          onSelect: () => {
            this.#strip.startGroupRename(groupId)
          },
        },
        {
          label: group.collapsed ? m.expandGroup() : m.collapseGroup(),
          action: group.collapsed ? "expand-group" : "collapse-group",
          disabled: cantCollapse,
          onSelect: change((workspace) => setGroupCollapsed(workspace, groupId, !group.collapsed)),
        },
        {
          label: group.pinned ? m.unpinGroup() : m.pinGroup(),
          action: group.pinned ? "unpin-group" : "pin-group",
          icon: "pin",
          onSelect: change((workspace) => setGroupPinned(workspace, groupId, !group.pinned)),
        },
        "separator",
        ...GROUP_COLORS.map((color): MenuEntry => ({
          label: COLOR_LABELS[color](),
          action: `group-color-${color}`,
          swatch: color,
          checked: group.color === color,
          onSelect: change((workspace) => setGroupColor(workspace, groupId, color)),
        })),
        "separator",
        {
          label: m.ungroup(),
          action: "ungroup",
          onSelect: change((workspace) => ungroup(workspace, groupId)),
        },
        {
          label: m.closeGroup(),
          action: "close-group",
          icon: "close",
          onSelect: change((workspace) => closeGroup(workspace, groupId)),
        },
      ],
      place,
    )
  }

  /**
   * Returns the menu entry that opens a file in a browser tab of its own, where it stays even when files open in the workspace.
   *
   * @param url - The file's address.
   * @returns The entry.
   */
  #ownTabEntry(url: string): MenuEntry {
    return {
      label: m.openInOwnTab(),
      action: "open-in-own-tab",
      icon: "externalLink",
      onSelect: () => {
        void chrome.tabs.create({ url: `${url}${STANDALONE_HASH}` })
      },
    }
  }

  /**
   * Creates the note over a view that shows the stored copy of a file: why, when the copy was
   * stored, and what can be done.
   *
   * @param tab - The tab.
   * @param copy - Why the view shows the copy, and when it was stored.
   * @param viewer - The view, which the note is taken out of when the copy is kept.
   * @returns The note.
   */
  #createCopyNote(tab: Tab, copy: ShownCopy, viewer: Viewer): HTMLElement {
    const date = new Intl.DateTimeFormat(getLocale(), { dateStyle: "medium", timeStyle: "short" }).format(copy.savedAt)
    const { name } = tab
    const texts = {
      changed: { title: m.copyChangedTitle({ name }), hint: m.copyChangedHint({ date }) },
      gone: { title: m.fileUnreadableTitle({ name }), hint: m.copyGoneHint({ date }) },
      locked: { title: m.fileNeedsPermissionTitle({ name }), hint: m.copyLockedHint({ date }) },
    }[copy.status]
    const button = (label: string, action: string, onClick: () => void): HTMLButtonElement =>
      createButton({ label, action, variant: "outline", onClick })
    const readAgain = (): void => {
      void this.#read(tab.id, true)
    }
    const actions = createElement("div", CLASS.tabMessageActions)
    if (copy.status === "changed") {
      actions.append(
        button(m.showFileNow(), "show-file-now", () => {
          void this.#read(tab.id, true, true)
        }),
        button(m.openFileNowInNewTab(), "open-file-now-in-new-tab", () => {
          this.#openFileInNewTab(tab.id)
        }),
      )
    } else if (copy.status === "gone") {
      actions.append(
        button(m.tryAgain(), "try-again", readAgain),
        button(m.chooseFile(), "choose-file", () => {
          void this.#chooseFile(tab.id)
        }),
      )
    } else {
      actions.append(button(m.allowReading(), "allow-reading", readAgain))
    }
    actions.append(
      button(m.keepStoredCopy(), "keep-stored-copy", () => {
        viewer.setNotice(null)
      }),
    )
    const note = createElement("section", CLASS.copyNote)
    note.setAttribute("role", "status")
    const title = createElement("h2")
    title.append(createIcon("alert"), texts.title)
    note.append(title, createElement("p", undefined, texts.hint), actions)
    return note
  }

  /**
   * Opens a tab's file as it is now in a new tab, next to the tab that shows its stored copy.
   *
   * @param id - The tab's id.
   */
  #openFileInNewTab(id: string): void {
    const tab = tabById(this.#workspace, id)
    if (!tab || tab.location.kind === "session") return
    const opened = openTab(this.#workspace, {
      id: crypto.randomUUID(),
      name: tab.name,
      location: tab.location,
      pinned: false,
    })
    this.#update(opened)
  }

  /**
   * Creates what a tab shows when its file can't be read: why, and what can be done.
   *
   * @param tab - The tab.
   * @param reason - Why the file can't be read.
   * @returns The element.
   */
  #createProblem(tab: Tab, reason: ReadFailure): HTMLElement {
    const needsPermission = reason === "needs-permission"
    const element = createElement("section", CLASS.tabMessage)
    const title = createElement("h2")
    title.append(
      createIcon("alert"),
      needsPermission ? m.fileNeedsPermissionTitle({ name: tab.name }) : m.fileUnreadableTitle({ name: tab.name }),
    )
    const actions = createElement("div", CLASS.tabMessageActions)
    actions.append(
      createButton({
        label: needsPermission ? m.allowReading() : m.tryAgain(),
        action: needsPermission ? "allow-reading" : "try-again",
        variant: "outline",
        onClick: () => {
          void this.#read(tab.id, true)
        },
      }),
      createButton({
        label: m.chooseFile(),
        action: "choose-file",
        icon: "folderOpen",
        onClick: () => {
          void this.#chooseFile(tab.id)
        },
      }),
      createButton({
        label: m.closeTab(),
        action: "close-tab",
        onClick: () => {
          this.#update(closeTab(this.#workspace, tab.id))
        },
      }),
    )
    const hint = needsPermission ? m.fileNeedsPermissionHint() : m.fileUnreadableHint()
    element.append(title, createElement("p", undefined, hint), actions)
    return element
  }

  /**
   * Creates what a comparison shows when the file of one of its tabs can't be read.
   *
   * @param tab - The comparison's tab.
   * @param side - The tab whose file can't be read.
   * @returns The element.
   */
  #createComparisonProblem(tab: Tab, side: Tab): HTMLElement {
    const element = createElement("section", CLASS.tabMessage)
    const title = createElement("h2")
    const name = tabLabels(this.#workspace.tabs).get(side.id) ?? side.name
    title.append(createIcon("alert"), m.compareSideProblem({ name }))
    const actions = createElement("div", CLASS.tabMessageActions)
    actions.append(
      createButton({
        label: m.showTab(),
        action: "show-tab",
        variant: "outline",
        onClick: () => {
          this.#update(activateTab(this.#workspace, side.id))
        },
      }),
      createButton({
        label: m.closeTab(),
        action: "close-tab",
        onClick: () => {
          this.#update(closeTab(this.#workspace, tab.id))
        },
      }),
    )
    element.append(title, actions)
    return element
  }

  /**
   * Shows a short notice at the bottom of the page for a few seconds.
   *
   * @param text - The notice.
   */
  #notify(text: string): void {
    clearTimeout(this.#noticeTimer)
    this.#notice.textContent = text
    this.#notice.hidden = false
    this.#noticeTimer = setTimeout(() => {
      this.#notice.hidden = true
    }, NOTICE_MS)
  }

  /** Opens files dropped anywhere on the page, and shows where they can be dropped while they are dragged. */
  #listenToDrops(): void {
    const carriesFiles = (event: DragEvent): boolean => event.dataTransfer?.types.includes("Files") === true
    document.addEventListener("dragover", (event) => {
      if (!carriesFiles(event)) return
      event.preventDefault()
      if (event.dataTransfer) event.dataTransfer.dropEffect = "copy"
      this.#dropOverlay.hidden = false
    })
    document.addEventListener("dragleave", (event) => {
      if (event.relatedTarget === null) this.#dropOverlay.hidden = true
    })
    document.addEventListener("drop", (event) => {
      this.#dropOverlay.hidden = true
      if (!carriesFiles(event) || !event.dataTransfer) return
      event.preventDefault()
      void droppedFiles(event.dataTransfer).then((files) => this.addFiles(files))
    })
  }
}

/**
 * Creates what the workspace shows when no file is open.
 *
 * @returns The element.
 */
function createEmptyState(): HTMLElement {
  const element = createElement("section", CLASS.workspaceEmpty)
  const title = createElement("h2")
  title.append(createIcon("file"), m.workspaceEmptyTitle())
  element.append(title, createElement("p", undefined, m.workspaceEmptyHint()))
  return element
}

/**
 * Creates what a tab shows while its file is read.
 *
 * @param tab - The tab.
 * @returns The element.
 */
function createLoading(tab: Tab): HTMLElement {
  const element = createElement("section", CLASS.tabMessage)
  element.appendChild(createElement("p", undefined, m.loadingFile({ name: tab.name })))
  return element
}

/**
 * Tells whether a tab shows the stored copy of its file.
 *
 * @param status - What the tab shows, compared with the copy.
 * @returns Whether it shows the copy.
 */
function showsCopy(status: CopyStatus): status is ShownCopy["status"] {
  return status === "changed" || status === "gone" || status === "locked"
}
