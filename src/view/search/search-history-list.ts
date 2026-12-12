import { m } from "../../paraglide/messages";
import type { SavedSearch, SearchHistory } from "./search-history";
import { CLASS } from "../classes";
import type { Component } from "../component";
import { appendSpan, createButton, createElement } from "../dom";
import { createIcon } from "../icons";
import { ACTION } from "../actions";

/** What the switches of a search show in the list, in the order of the search box. */
const SWITCH_LABELS = [
  ["caseSensitive", "Aa"],
  ["wholeWord", "ab"],
  ["regex", ".*"],
] as const;

/** How many lists were made, which gives each one its own id when several files share a page. */
let listCount = 0;

/** A search shown in the list, and whether it is one of the open file's own. */
interface Entry {
  /** The search. */
  readonly search: SavedSearch;
  /** Whether it was run in the open file, not in another one. */
  readonly isOwn: boolean;
  /** Its item in the list. */
  readonly element: HTMLElement;
}

/**
 * The list of earlier searches under the search box.
 *
 * @remarks
 * It shows the open file's own searches, newest first, and below them the newest searches of
 * other files. The input keeps the focus: the arrow keys mark an entry, Enter runs it and
 * Shift+Delete removes it. The search box passes the keys on (see {@link SearchHistoryList.onKey}).
 */
export class SearchHistoryList implements Component {
  readonly element = createElement("div", CLASS.history);

  readonly #history: SearchHistory;
  readonly #input: HTMLInputElement;
  readonly #onChoose: (search: SavedSearch) => void;
  #entries: Entry[] = [];
  #active = -1;
  #filter = "";

  /**
   * Creates the list. It is hidden until {@link SearchHistoryList.open} is called.
   *
   * @param history - The stored searches.
   * @param input - The search box's input, which the list belongs to.
   * @param onChoose - Called with the search that was clicked or chosen with Enter.
   */
  constructor(history: SearchHistory, input: HTMLInputElement, onChoose: (search: SavedSearch) => void) {
    this.#history = history;
    this.#input = input;
    this.#onChoose = onChoose;
    this.element.id = `xb-search-history-${String(++listCount)}`;
    this.element.setAttribute("role", "listbox");
    this.element.setAttribute("aria-label", m.earlierSearches());
    this.element.hidden = true;
    input.setAttribute("aria-controls", this.element.id);
    input.setAttribute("aria-expanded", "false");
    // Clicks in the list leave the focus in the input, so the list stays open.
    this.element.addEventListener("mousedown", (event) => {
      event.preventDefault();
    });
  }

  /**
   * Whether the list is shown.
   *
   * @returns True if it is.
   */
  get isOpen(): boolean {
    return !this.element.hidden;
  }

  /**
   * Reads the stored searches. The list is busy until they are read, and opens then if the
   * empty input has the focus, as it would have when it got the focus.
   *
   * @returns A promise that settles once the searches are read.
   */
  async load(): Promise<void> {
    this.element.setAttribute("aria-busy", "true");
    await this.#history.load();
    this.element.setAttribute("aria-busy", "false");
    if (document.activeElement === this.#input && this.#input.value === "") this.open("");
  }

  /**
   * Shows the earlier searches that contain a text. The list stays hidden if there are none.
   *
   * @param filter - The text, or an empty string for all of them.
   */
  open(filter: string): void {
    this.#filter = filter.trim().toLowerCase();
    this.#render();
  }

  /** Hides the list. */
  close(): void {
    this.element.hidden = true;
    this.#input.setAttribute("aria-expanded", "false");
    this.#input.removeAttribute("aria-activedescendant");
    this.#active = -1;
  }

  /**
   * Handles a key pressed in the input while the list is open.
   *
   * @param event - The key press.
   * @returns Whether the list used the key.
   */
  onKey(event: KeyboardEvent): boolean {
    if (!this.isOpen) return false;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      const down = event.key === "ArrowDown";
      if (this.#active === -1) this.#mark(down ? 0 : this.#entries.length - 1);
      else this.#mark(this.#active + (down ? 1 : -1));
      return true;
    }
    const entry = this.#entries[this.#active];
    if (!entry) return false;
    if (event.key === "Enter") {
      this.#choose(entry.search);
      return true;
    }
    if (event.key === "Delete" && event.shiftKey) {
      this.#remove(entry);
      return true;
    }
    return false;
  }

  /** Builds the list from the stored searches, and shows it if any match the filter. */
  #render(): void {
    const matches = (search: SavedSearch): boolean => search.text.toLowerCase().includes(this.#filter);
    const own = this.#history.own.filter(matches);
    const elsewhere = this.#history.elsewhere.filter(matches);
    const marked = this.#entries[this.#active]?.search.text;
    this.#entries = [];
    this.element.replaceChildren();
    for (const search of own) this.#addEntry(search, true);
    if (elsewhere.length > 0) {
      const heading = createElement("div", CLASS.historyHeading, m.recentElsewhere());
      heading.setAttribute("role", "presentation");
      this.element.appendChild(heading);
      for (const search of elsewhere) this.#addEntry(search, false);
    }
    if (own.length > 0) {
      const footer = createElement("div", CLASS.historyFooter);
      footer.setAttribute("role", "presentation");
      footer.appendChild(
        createButton({
          label: m.clearFileHistory(),
          action: ACTION.clearFileHistory,
          onClick: () => {
            void this.#history.clearOwn().then(() => {
              this.#render();
            });
          },
        }),
      );
      this.element.appendChild(footer);
    }
    const isEmpty = this.#entries.length === 0;
    this.element.hidden = isEmpty;
    this.#input.setAttribute("aria-expanded", String(!isEmpty));
    this.#mark(this.#entries.findIndex((entry) => entry.search.text === marked));
  }

  /**
   * Adds a row for a search.
   *
   * @param search - The search.
   * @param isOwn - Whether it is one of the open file's own searches.
   */
  #addEntry(search: SavedSearch, isOwn: boolean): void {
    const row = createElement("div", CLASS.historyOption);
    row.id = `${this.element.id}-${String(this.#entries.length)}`;
    row.setAttribute("role", "option");
    row.setAttribute("aria-selected", "false");
    row.appendChild(createIcon("history"));
    appendSpan(row, search.text, CLASS.historyText);
    const switches = SWITCH_LABELS.filter(([option]) => search.options[option]).map(([, label]) => label);
    if (switches.length > 0) appendSpan(row, switches.join(" "), CLASS.historySwitches);
    const entry = { search, isOwn, element: row };
    const remove = createButton({
      label: isOwn ? m.removeOwnSearch() : m.removeSearchEverywhere(),
      action: ACTION.removeSearch,
      icon: "close",
      iconOnly: true,
      onClick: (event) => {
        event.stopPropagation();
        this.#remove(entry);
      },
    });
    remove.tabIndex = -1;
    row.appendChild(remove);
    row.addEventListener("click", () => {
      this.#choose(search);
    });
    this.#entries.push(entry);
    this.element.appendChild(row);
  }

  /**
   * Marks an entry for the keyboard, wrapping around at the ends.
   *
   * @param index - The entry's place in the list, or -1 for none.
   */
  #mark(index: number): void {
    const count = this.#entries.length;
    this.#active = count === 0 || index === -1 ? -1 : (index + count) % count;
    this.#entries.forEach((entry, i) => {
      entry.element.setAttribute("aria-selected", String(i === this.#active));
    });
    const active = this.#entries[this.#active];
    if (active) {
      this.#input.setAttribute("aria-activedescendant", active.element.id);
      active.element.scrollIntoView({ block: "nearest" });
    } else {
      this.#input.removeAttribute("aria-activedescendant");
    }
  }

  /**
   * Runs a search and closes the list.
   *
   * @param search - The search.
   */
  #choose(search: SavedSearch): void {
    this.close();
    this.#onChoose(search);
  }

  /**
   * Removes a search from the history: an own one from this file, another file's from every file.
   *
   * @param entry - The search's row.
   */
  #remove(entry: Entry): void {
    void this.#history.remove(entry.search.text, !entry.isOwn).then(() => {
      this.#render();
    });
  }
}
