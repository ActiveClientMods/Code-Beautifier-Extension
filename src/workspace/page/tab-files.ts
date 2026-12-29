/**
 * Where the file of each tab is read from.
 *
 * @packageDocumentation
 */
import {
  type FileHandle,
  type PickedFile,
  readBlob,
  readHandle,
  type ReadResult,
  readUrl,
} from "../storage/file-access";
import { forgetHandles, loadHandle, saveHandle } from "../storage/handle-store";
import type { Tab, TabLocation } from "../state/workspace";

/** What a tab reads when its file can't be found. */
const UNREADABLE: ReadResult = { ok: false, reason: "unreadable" };

/**
 * Reads the files of tabs from where they are: by their address, by the handle the browser gave
 * for a picked or dropped file, or, where neither works, from the file picked or the text sent
 * in this session, which it keeps until the tab closes.
 */
export class TabFiles {
  readonly #handles = new Map<string, FileHandle>();
  /** The files of tabs that last only while the page is open, or their text where it was sent. */
  readonly #sessionFiles = new Map<string, File | string>();

  /**
   * Reads the file of a tab.
   *
   * @param tab - The tab.
   * @param mayAsk - Whether the browser may ask for permission, which it only does right after a click.
   * @returns The text of the file, or why it could not be read.
   */
  async read(tab: Tab, mayAsk: boolean): Promise<ReadResult> {
    const { location } = tab;
    if (location.kind === "compare") return UNREADABLE;
    if (location.kind === "url") return readUrl(location.url);
    if (location.kind === "session" || location.kind === "response") {
      const file = this.#sessionFiles.get(tab.id);
      if (typeof file === "string") return { ok: true, text: file };
      return file ? readBlob(file) : UNREADABLE;
    }
    const handle = this.#handles.get(tab.id) ?? (await loadHandle(location.key));
    if (!handle) return UNREADABLE;
    this.#handles.set(tab.id, handle);
    return readHandle(handle, mayAsk);
  }

  /**
   * Keeps the text a file's or response's own browser tab sent, for a tab that can't read it by its address.
   *
   * @param id - The tab's id.
   * @param text - The text.
   */
  keepText(id: string, text: string): void {
    this.#sessionFiles.set(id, text);
  }

  /**
   * Makes a new tab for a file, keeping its handle where the browser gives one.
   *
   * @param picked - The file.
   * @returns The tab, or undefined if the file could not be kept.
   */
  async tabFor(picked: PickedFile): Promise<Tab | undefined> {
    const id = crypto.randomUUID();
    const location = await this.keep(id, picked);
    return location ? { id, name: picked.name, location, pinned: false } : undefined;
  }

  /**
   * Keeps what is needed to read a file again: its handle, or else the file for this session.
   *
   * @param id - The tab the file is for.
   * @param picked - The file.
   * @returns Where the tab reads it from, or undefined if it could not be kept.
   */
  async keep(id: string, picked: PickedFile): Promise<TabLocation | undefined> {
    if (picked.handle) {
      try {
        await saveHandle(id, picked.handle);
        this.#handles.set(id, picked.handle);
        return { kind: "handle", key: id };
      } catch {
        // The browser can't keep the handle, so the file lasts for this session
      }
    }
    const file = picked.file ?? (await picked.handle?.getFile().catch(() => undefined));
    if (!file) return undefined;
    this.#sessionFiles.set(id, file);
    return { kind: "session" };
  }

  /**
   * Finds the tab that shows the file of a handle.
   *
   * @param tabs - The open tabs.
   * @param handle - The handle.
   * @returns The tab's id, or undefined if no tab shows the file.
   */
  async tabOfHandle(tabs: readonly Tab[], handle: FileHandle): Promise<string | undefined> {
    for (const tab of tabs) {
      if (tab.location.kind !== "handle") continue;
      const known = this.#handles.get(tab.id) ?? (await loadHandle(tab.location.key));
      if (known && (await known.isSameEntry(handle).catch(() => false))) return tab.id;
    }
    return undefined;
  }

  /**
   * Forgets the files of closed tabs, and the stored handles no open tab reads from.
   *
   * @param closed - The closed tabs.
   * @param open - The tabs that stay open.
   */
  forget(closed: readonly Tab[], open: readonly Tab[]): void {
    for (const { id } of closed) {
      this.#handles.delete(id);
      this.#sessionFiles.delete(id);
    }
    if (!closed.some(({ location }) => location.kind === "handle")) return;
    const kept = new Set(open.flatMap(({ location }) => (location.kind === "handle" ? [location.key] : [])));
    void forgetHandles((key) => kept.has(key));
  }
}
