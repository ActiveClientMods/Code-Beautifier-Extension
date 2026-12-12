import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";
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
const command = (action: string, changes: Partial<Exclude<MenuEntry, "separator">> = {}): MenuEntry => ({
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
function item(action: string): HTMLButtonElement {
  const button = document.querySelector<HTMLButtonElement>(`[data-action="${action}"]`);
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
    const menu = openMenu([command("pin"), "separator", command("close")]);
    expect(menu.getAttribute("role")).toBe("menu");
    expect(menu.getAttribute("aria-label")).toBe("Tab");
    expect(Array.from(menu.children, (child) => child.getAttribute("role"))).toEqual([
      "menuitem",
      "separator",
      "menuitem",
    ]);
    expect(document.activeElement).toBe(item("pin"));
  });

  test("runs a command when it is chosen", () => {
    openMenu([command("pin"), command("close")]);
    item("close").click();
    expect(chosen).toEqual(["close"]);
  });

  test("shows a colour before a label, and which of a set is chosen", () => {
    openMenu([command("red", { swatch: "red", checked: true }), command("blue", { swatch: "blue", checked: false })]);
    const swatch = item("red").firstElementChild;
    expect(swatch?.classList.contains(CLASS.menuSwatch)).toBe(true);
    expect(swatch instanceof HTMLElement ? swatch.dataset["color"] : undefined).toBe("red");
    expect([item("red"), item("blue")].map((each) => each.getAttribute("role"))).toEqual([
      "menuitemradio",
      "menuitemradio",
    ]);
    expect([item("red"), item("blue")].map((each) => each.getAttribute("aria-checked"))).toEqual(["true", "false"]);
  });

  test("leaves out the colour and the chosen state of other commands", () => {
    openMenu([command("pin")]);
    expect(item("pin").querySelector(`.${CLASS.menuSwatch}`)).toBeNull();
    expect(item("pin").hasAttribute("aria-checked")).toBe(false);
  });

  test("the arrow keys, Home and End move between the commands that can be chosen, around the ends", () => {
    const menu = openMenu([command("a"), command("off", { disabled: true }), command("b"), command("c")]);
    expect(item("off").disabled).toBe(true);
    press(menu, "ArrowDown");
    expect(document.activeElement).toBe(item("b"));
    press(menu, "End");
    expect(document.activeElement).toBe(item("c"));
    press(menu, "ArrowDown");
    expect(document.activeElement).toBe(item("a"));
    press(menu, "ArrowUp");
    expect(document.activeElement).toBe(item("c"));
    press(menu, "Home");
    expect(document.activeElement).toBe(item("a"));
  });
});
