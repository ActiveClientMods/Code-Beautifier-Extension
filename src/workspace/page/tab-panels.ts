/**
 * What each tab shows, of which only the tab in front's is on the page.
 *
 * @packageDocumentation
 */
import type { OpenedFile } from "../../formats/core/language"
import { CLASS } from "../../view/classes"
import type { Component } from "../../view/component"
import { createElement } from "../../view/dom"
import type { Viewer } from "../../view/viewer"
import type { CompareView } from "../compare/compare-view"
import type { ReadFailure } from "../storage/file-access"
import { type TabMark, tabElementId, tabPanelId } from "../tab-strip/tab-elements"
import { createEmptyState, type ShownCopy } from "./tab-messages"

/**
 * What a tab shows: its file or the file's stored copy, how two files differ, a note that the
 * file is being read, why it can't be read, or why two files can't be compared.
 */
export type TabContent =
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

/**
 * The panels of the tabs: the content of each tab that was shown, labelled by its tab, with
 * only the one in front on the page, or a note that no file is open.
 */
export class TabPanels implements Component {
  readonly element = createElement("div", CLASS.tabPanels)
  readonly #contents = new Map<string, TabContent>()
  readonly #empty = createEmptyState()
  #shownId: string | null = null

  /** Creates the panels, with the note that no file is open. */
  constructor() {
    this.element.appendChild(this.#empty)
  }

  /**
   * Returns what a tab shows.
   *
   * @param id - The tab's id.
   * @returns Its content, or undefined if it has shown nothing yet.
   */
  get(id: string): TabContent | undefined {
    return this.#contents.get(id)
  }

  /**
   * Tells whether a tab has shown something.
   *
   * @param id - The tab's id.
   * @returns Whether it has content.
   */
  has(id: string): boolean {
    return this.#contents.has(id)
  }

  /**
   * Returns the marks of the tabs whose content says something about their file: that it is
   * being read, can't be read, or shows its stored copy.
   *
   * @returns The mark of each such tab, by its id.
   */
  marks(): Map<string, TabMark> {
    const marks = new Map<string, TabMark>()
    for (const [id, content] of this.#contents) {
      if (content.kind === "loading") marks.set(id, "loading")
      else if (content.kind === "problem") marks.set(id, content.reason)
      else if (content.kind === "view" && content.copy) marks.set(id, "stored-copy")
    }
    return marks
  }

  /**
   * Puts a tab's content in place of what it showed, in front if the tab is.
   *
   * @param id - The tab's id.
   * @param content - The content.
   */
  set(id: string, content: TabContent): void {
    this.remove(id)
    this.#contents.set(id, content)
    const viewer = "viewer" in content ? content.viewer : undefined
    const element = "viewer" in content ? content.viewer.element : content.element
    element.id = tabPanelId(id)
    element.setAttribute("role", "tabpanel")
    element.setAttribute("aria-labelledby", tabElementId(id))
    this.element.appendChild(element)
    const isShown = id === this.#shownId
    if (viewer && !isShown) viewer.deactivate()
    else if (viewer) scrollToTop()
    else if (isShown) showMessage(element)
    else element.hidden = true
  }

  /**
   * Changes why a tab shows the text it shows, and the note over its view, which stays as it is,
   * so its folding and scroll position stay.
   *
   * @param id - The tab's id. Nothing happens unless it shows a file's text.
   * @param copy - Why the text is the stored copy, or null if it is the file as it is.
   * @param note - The note over the view, or null for none.
   */
  setCopy(id: string, copy: ShownCopy | null, note: HTMLElement | null): void {
    const content = this.#contents.get(id)
    if (content?.kind !== "view") return
    content.viewer.setNotice(note)
    this.#contents.set(id, { ...content, copy })
  }

  /**
   * Brings a tab's content to the front, and puts the one in front before behind it.
   *
   * @param id - The tab's id, or null to show that no file is open.
   * @returns Whether the tab just came to the front without content, so its file is still to be read.
   */
  show(id: string | null): boolean {
    this.#empty.hidden = id !== null
    if (id === this.#shownId) return false
    const previous = this.#shownId === null ? undefined : this.#contents.get(this.#shownId)
    if (previous && "viewer" in previous) previous.viewer.deactivate()
    else if (previous) previous.element.hidden = true
    this.#shownId = id
    const content = id === null ? undefined : this.#contents.get(id)
    if (content && "viewer" in content) content.viewer.activate()
    else if (content) showMessage(content.element)
    return id !== null && !content
  }

  /**
   * Takes a tab's content out of the page.
   *
   * @param id - The tab's id.
   */
  remove(id: string): void {
    const content = this.#contents.get(id)
    if (content && "viewer" in content) content.viewer.dispose()
    else content?.element.remove()
    this.#contents.delete(id)
  }

  /**
   * Forgets a closed tab.
   *
   * @param id - The tab's id.
   */
  forget(id: string): void {
    this.remove(id)
    if (this.#shownId === id) this.#shownId = null
  }
}

/**
 * Shows what a tab shows in place of its file, at the top of the page.
 *
 * @param element - The note that the file is being read, or why it can't be.
 */
function showMessage(element: HTMLElement): void {
  element.hidden = false
  scrollToTop()
}

/** Scrolls the page to its top at once. */
function scrollToTop(): void {
  scrollTo({ top: 0, left: 0, behavior: "instant" })
}
