import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";
import { ACTION, type Action, actionSelector, groupColorAction } from "../../../../src/view/actions.ts";
import { CLASS } from "../../../../src/view/classes.ts";
import { Menu, type MenuEntry } from "../../../../src/view/components/menu.ts";

/** What the commands of the menu were chosen, in order. */
let chosen: string[] = [];

/**
 * Makes a command that records when it is chosen.
 *
 * @param action - The command's action, also its label.
 * @param changes - What differs from that.
 * @returns The command.
 */
const command = (action: Action, changes: Partial<Exclude<MenuEntry, "separator">> = {}): MenuEntry => ({
  label: action,
  action,
  onSelect: () => chosen.push(action),
  ...changes,
});

/**
 * Opens a menu on the page.
 *
 * @param entries - Its commands.
 * @returns The menu's element.
 */
function openMenu(entries: readonly MenuEntry[]): HTMLElement {
  const menu = new Menu("Tab");
  document.body.appendChild(menu.element);
  menu.open(entries, { x: 10, y: 10 });
  return menu.element;
}

/**
 * Returns the button of a command.
 *
 * @param action - The command's action.
 * @returns The button.
 * @throws When the menu has no such command.
 */
function item(action: Action): HTMLButtonElement {
  const button = document.querySelector<HTMLButtonElement>(actionSelector(action));
  if (!button) throw new Error(`No command ${action}`);
  return button;
}

/**
 * Presses a key in the menu.
 *
 * @param menu - The menu's element.
 * @param key - The key.
 */
function press(menu: HTMLElement, key: string): void {
  menu.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
}

beforeAll(() => {
  // happy-dom has no Popover API, and the menu only needs it to show above the page
  Object.assign(HTMLElement.prototype, { showPopover: () => undefined, hidePopover: () => undefined });
});

afterEach(() => {
  chosen = [];
  document.body.replaceChildren();
});

afterAll(() => {
  Reflect.deleteProperty(HTMLElement.prototype, "showPopover");
  Reflect.deleteProperty(HTMLElement.prototype, "hidePopover");
});

describe("Menu", () => {
  test("shows its commands in order, with lines between groups, and focuses the first one", () => {
    const menu = openMenu([command(ACTION.pinTab), "separator", command(ACTION.closeTab)]);
    expect(menu.getAttribute("role")).toBe("menu");
    expect(menu.getAttribute("aria-label")).toBe("Tab");
    expect(Array.from(menu.children, (child) => child.getAttribute("role"))).toEqual([
      "menuitem",
      "separator",
      "menuitem",
    ]);
    expect(document.activeElement).toBe(item(ACTION.pinTab));
  });

  test("runs a command when it is chosen", () => {
    openMenu([command(ACTION.pinTab), command(ACTION.closeTab)]);
    item(ACTION.closeTab).click();
    expect(chosen).toEqual([ACTION.closeTab]);
  });

  test("shows a colour before a label, and which of a set is chosen", () => {
    openMenu([
      command(groupColorAction("red"), { swatch: "red", checked: true }),
      command(groupColorAction("blue"), { swatch: "blue", checked: false }),
    ]);
    const swatch = item(groupColorAction("red")).firstElementChild;
    expect(swatch?.classList.contains(CLASS.menuSwatch)).toBe(true);
    expect(swatch instanceof HTMLElement ? swatch.dataset["color"] : undefined).toBe("red");
    expect(
      [item(groupColorAction("red")), item(groupColorAction("blue"))].map((each) => each.getAttribute("role")),
    ).toEqual(["menuitemradio", "menuitemradio"]);
    expect(
      [item(groupColorAction("red")), item(groupColorAction("blue"))].map((each) => each.getAttribute("aria-checked")),
    ).toEqual(["true", "false"]);
  });

  test("leaves out the colour and the chosen state of other commands", () => {
    openMenu([command(ACTION.pinTab)]);
    expect(item(ACTION.pinTab).querySelector(`.${CLASS.menuSwatch}`)).toBeNull();
    expect(item(ACTION.pinTab).hasAttribute("aria-checked")).toBe(false);
  });

  test("the arrow keys, Home and End move between the commands that can be chosen, around the ends", () => {
    const menu = openMenu([
      command(ACTION.pinTab),
      command(ACTION.renameTab, { disabled: true }),
      command(ACTION.closeTab),
      command(ACTION.ungroup),
    ]);
    expect(item(ACTION.renameTab).disabled).toBe(true);
    press(menu, "ArrowDown");
    expect(document.activeElement).toBe(item(ACTION.closeTab));
    press(menu, "End");
    expect(document.activeElement).toBe(item(ACTION.ungroup));
    press(menu, "ArrowDown");
    expect(document.activeElement).toBe(item(ACTION.pinTab));
    press(menu, "ArrowUp");
    expect(document.activeElement).toBe(item(ACTION.ungroup));
    press(menu, "Home");
    expect(document.activeElement).toBe(item(ACTION.pinTab));
  });
});
