import { CLASS } from "../classes";
import type { Component } from "../component";
import { createButton, createElement } from "../dom";
import type { IconName } from "../icons";
import type { Action } from "../actions";

/** An item of a menu: a command, or a line between groups of commands. */
export type MenuEntry =
  | {
      /** What the command shows. */
      readonly label: string;
      /** Names the command in its `data-action` attribute, which the tests use to find it. */
      readonly action: Action;
      /** The icon shown before the label, if any. */
      readonly icon?: IconName;
      /** A colour shown before the label, by its name, such as `blue`. */
      readonly swatch?: string;
      /** Whether the command is the chosen one of a set, such as the colour of a group. Leave it out for other commands. */
      readonly checked?: boolean;
      /** Whether the command is shown but can't be chosen. */
      readonly disabled?: boolean;
      /** Runs the command, after the menu closed. */
      readonly onSelect: () => void;
    }
  | "separator";

/** Where a menu opens: under an element, or at a point such as where the pointer was. */
export type MenuPlace =
  | Element
  | {
      /** The distance from the left edge of the window, in CSS pixels. */
      readonly x: number;
      /** The distance from the top edge of the window, in CSS pixels. */
      readonly y: number;
    };

/** The gap between a menu and the edges of the window. */
const EDGE_GAP = 8;

/**
 * A menu of commands that opens above the page, such as the menu of a tab.
 *
 * @remarks
 * It uses the Popover API, so a click elsewhere or Escape closes it, and it shows above
 * everything else. The arrow keys, Home and End move between its commands. When it closes,
 * the focus goes back to where it was before it opened.
 */
export class Menu implements Component {
  readonly element = createElement("div", CLASS.menu);
  #returnFocus: HTMLElement | null = null;

  /**
   * Creates the menu. Its owner adds it to the page, and opens it with {@link Menu.open}.
   *
   * @param label - What the menu is called, for screen readers.
   */
  constructor(label: string) {
    this.element.popover = "auto";
    this.element.setAttribute("role", "menu");
    this.element.setAttribute("aria-label", label);
    this.element.addEventListener("keydown", (event) => {
      this.#onKeyDown(event);
    });
    this.element.addEventListener("toggle", (event) => {
      if (event.newState !== "closed") return;
      const focus = this.#returnFocus;
      this.#returnFocus = null;
      if (
        focus?.isConnected &&
        (document.activeElement === document.body || this.element.contains(document.activeElement))
      ) {
        focus.focus();
      }
    });
  }

  /**
   * Opens the menu with some commands.
   *
   * @param entries - The commands, in order.
   * @param place - Where it opens.
   */
  open(entries: readonly MenuEntry[], place: MenuPlace): void {
    if (this.element.matches(":popover-open")) this.element.hidePopover();
    this.#returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this.element.replaceChildren(
      ...entries.map((entry) => (entry === "separator" ? this.#createSeparator() : this.#createItem(entry))),
    );
    this.element.showPopover();
    this.#place(place);
    this.#items()[0]?.focus();
  }

  /** Closes the menu. */
  close(): void {
    if (this.element.matches(":popover-open")) this.element.hidePopover();
  }

  /**
   * Creates the button of a command.
   *
   * @param entry - The command.
   * @returns The button.
   */
  #createItem(entry: Exclude<MenuEntry, "separator">): HTMLButtonElement {
    const button = createButton({
      label: entry.label,
      action: entry.action,
      ...(entry.icon ? { icon: entry.icon } : {}),
      onClick: () => {
        this.close();
        entry.onSelect();
      },
    });
    button.classList.add(CLASS.menuItem);
    button.setAttribute("role", entry.checked === undefined ? "menuitem" : "menuitemradio");
    if (entry.checked !== undefined) button.setAttribute("aria-checked", String(entry.checked));
    if (entry.swatch !== undefined) {
      const swatch = createElement("span", CLASS.menuSwatch);
      swatch.dataset["color"] = entry.swatch;
      button.prepend(swatch);
    }
    button.tabIndex = -1;
    button.disabled = entry.disabled === true;
    return button;
  }

  /**
   * Creates a line between groups of commands.
   *
   * @returns The line.
   */
  #createSeparator(): HTMLElement {
    const separator = createElement("div", CLASS.menuSeparator);
    separator.setAttribute("role", "separator");
    return separator;
  }

  /**
   * Returns the commands that can be chosen.
   *
   * @returns Their buttons, in order.
   */
  #items(): HTMLButtonElement[] {
    return Array.from(this.element.querySelectorAll<HTMLButtonElement>(`.${CLASS.menuItem}:not(:disabled)`));
  }

  /**
   * Puts the menu under an element or at a point, within the window.
   *
   * @param place - Where it opens.
   */
  #place(place: MenuPlace): void {
    const box = place instanceof Element ? place.getBoundingClientRect() : null;
    const x = box ? box.left : place instanceof Element ? 0 : place.x;
    const y = box ? box.bottom + 2 : place instanceof Element ? 0 : place.y;
    const { offsetWidth: width, offsetHeight: height } = this.element;
    const left = Math.max(EDGE_GAP, Math.min(x, innerWidth - width - EDGE_GAP));
    const top = y + height + EDGE_GAP <= innerHeight ? y : Math.max(EDGE_GAP, (box ? box.top - 2 : y) - height);
    this.element.style.left = `${String(left)}px`;
    this.element.style.top = `${String(top)}px`;
  }

  /**
   * Moves between the commands with the arrow keys, Home and End. Tab closes the menu.
   *
   * @param event - The key press.
   */
  #onKeyDown(event: KeyboardEvent): void {
    const items = this.#items();
    const current = items.indexOf(document.activeElement as HTMLButtonElement);
    const next: Partial<Record<string, number>> = {
      ArrowDown: (current + 1) % items.length,
      ArrowUp: (current - 1 + items.length) % items.length,
      Home: 0,
      End: items.length - 1,
    };
    const index = next[event.key];
    if (index !== undefined) {
      event.preventDefault();
      items[index]?.focus();
    } else if (event.key === "Tab") {
      event.preventDefault();
      this.close();
    }
  }
}
