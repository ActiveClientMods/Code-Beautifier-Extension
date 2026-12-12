import { describe, expect, test } from "bun:test";
import { CLASS } from "../../../../src/view/classes.ts";
import type { TabGroup, Workspace } from "../../../../src/workspace/state/workspace.ts";
import { asked, press, stripOf, tabElement, useTabStripPage } from "../../support/tab-strip.ts";
import { tab } from "../../support/workspace.ts";

useTabStripPage();

describe("groups", () => {
  const ORDERS: TabGroup = { id: "g", name: "Orders", color: "green", pinned: false, collapsed: false };

  /**
   * Makes a workspace with a pinned tab, the group Orders of two tabs, and a tab after it.
   *
   * @param collapsed - Whether the group is collapsed, which brings the last tab to the front.
   * @returns The workspace.
   */
  const grouped = (collapsed = false): Workspace => ({
    tabs: [tab("p", { pinned: true }), tab("a", { groupId: "g" }), tab("b", { groupId: "g" }), tab("c")],
    groups: [{ ...ORDERS, collapsed }],
    activeId: collapsed ? "c" : "a",
  });

  /**
   * Returns the chip of the group, on its first tab.
   *
   * @returns The chip.
   * @throws When no tab carries a chip.
   */
  function chip(): HTMLElement {
    const element = document.querySelector<HTMLElement>(`.${CLASS.groupChip}`);
    if (!element) throw new Error("No chip");
    return element;
  }

  test("puts the chip on the group's first tab, and the group's colour and name on each of its tabs", () => {
    stripOf(grouped());
    expect(tabElement("a").firstElementChild).toBe(chip());
    expect(chip().textContent).toBe("Orders");
    expect(chip().dataset["color"]).toBe("green");
    expect(chip().ariaHidden).toBe("true");
    expect(tabElement("b").querySelector(`.${CLASS.groupChip}`)).toBeNull();
    for (const id of ["a", "b"]) {
      expect(tabElement(id).dataset["color"]).toBe("green");
      expect(tabElement(id).getAttribute("aria-description")).toBe("In the group Orders");
      expect(tabElement(id).title).toContain("In the group Orders");
    }
    expect(tabElement("c").dataset["groupId"]).toBeUndefined();
    expect(tabElement("c").hasAttribute("aria-description")).toBe(false);
  });

  test("shows only the chip of a collapsed group, with how many tabs it holds", () => {
    const strip = stripOf(grouped(true));
    expect(tabElement("a").children).toHaveLength(1);
    expect(chip().textContent).toBe("Orders2");
    expect(tabElement("a").dataset["collapsed"]).toBe("true");
    expect(tabElement("a").getAttribute("aria-expanded")).toBe("false");
    expect(tabElement("a").getAttribute("aria-label")).toBe("Orders, collapsed, 2 tabs");
    expect(tabElement("a").hidden).toBe(false);
    expect(tabElement("b").hidden).toBe(true);
    strip.render(grouped());
    expect(tabElement("a").dataset["collapsed"]).toBeUndefined();
    expect(tabElement("a").hasAttribute("aria-expanded")).toBe(false);
    expect(tabElement("a").hasAttribute("aria-label")).toBe(false);
    expect(tabElement("b").hidden).toBe(false);
  });

  test("drops the chip and colour of a tab that left its group", () => {
    const strip = stripOf(grouped());
    strip.render({ tabs: [tab("p", { pinned: true }), tab("a"), tab("b"), tab("c")], groups: [], activeId: "a" });
    expect(document.querySelector(`.${CLASS.groupChip}`)).toBeNull();
    expect(tabElement("a").dataset["color"]).toBeUndefined();
  });

  test("a click on the chip collapses the group, and on a collapsed group's tab opens it", () => {
    const strip = stripOf(grouped());
    chip().dispatchEvent(new MouseEvent("click", { bubbles: true }));
    tabElement("b")
      .querySelector(`.${CLASS.tabLabel}`)
      ?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    strip.render(grouped(true));
    tabElement("a").dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(asked).toEqual(["toggle g", "activate b", "toggle g"]);
  });

  test("a double click on the chip counts as one click, and renames nothing", () => {
    stripOf(grouped());
    chip().dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
    chip().dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 2 }));
    chip().dispatchEvent(new MouseEvent("dblclick", { bubbles: true, detail: 2 }));
    expect(asked).toEqual(["toggle g"]);
    expect(document.querySelector(`.${CLASS.tabRename}`)).toBeNull();
  });

  test("a right click on the chip opens the group's menu, and a middle click closes nothing", () => {
    stripOf(grouped());
    chip().dispatchEvent(new MouseEvent("contextmenu", { clientX: 40, clientY: 12, bubbles: true, cancelable: true }));
    chip().dispatchEvent(new MouseEvent("auxclick", { button: 1, bubbles: true }));
    tabElement("b").dispatchEvent(new MouseEvent("contextmenu", { clientX: 9, clientY: 9, bubbles: true }));
    expect(asked).toEqual(["group menu g 40,12", "menu b 9,9"]);
  });

  test("the arrow keys pass over hidden tabs and stop on a collapsed group without bringing it to the front", () => {
    stripOf(grouped(true));
    press(tabElement("c"), "ArrowLeft");
    expect(document.activeElement).toBe(tabElement("a"));
    press(tabElement("a"), "ArrowRight");
    press(tabElement("c"), "Home");
    expect(asked).toEqual(["activate c", "activate p"]);
  });

  test("the keys of a collapsed group act on the group, and Delete closes nothing", () => {
    stripOf(grouped(true));
    press(tabElement("a"), "Enter");
    press(tabElement("a"), "F10", { shiftKey: true });
    press(tabElement("a"), "Delete");
    press(tabElement("a"), "ArrowRight", { ctrlKey: true, shiftKey: true });
    press(tabElement("a"), "ArrowLeft", { ctrlKey: true, shiftKey: true });
    expect(asked).toEqual(["toggle g", "group menu g element", "move group g 2", "move group g 0"]);
  });

  test("F2 on a collapsed group renames the group in place of its chip", () => {
    stripOf(grouped(true));
    press(tabElement("a"), "F2");
    const input = document.querySelector(`.${CLASS.tabRename}`);
    if (!(input instanceof HTMLInputElement)) throw new Error("No field");
    expect(input.value).toBe("Orders");
    expect(input.getAttribute("aria-label")).toBe("Rename group");
    input.value = "Sales";
    press(input, "Enter");
    expect(asked).toEqual(["rename group g Sales"]);
    expect(document.querySelector(`.${CLASS.tabRename}`)).toBeNull();
  });

  test("renaming a group keeps its field when the strip is drawn again, and Escape keeps the old name", () => {
    const strip = stripOf(grouped());
    strip.startGroupRename("g");
    const input = document.querySelector(`.${CLASS.tabRename}`);
    strip.render({ ...grouped(), activeId: "b" });
    expect(document.querySelector(`.${CLASS.tabRename}`)).toBe(input);
    if (!(input instanceof HTMLInputElement)) throw new Error("No field");
    press(input, "Escape");
    expect(asked).toEqual([]);
    expect(chip().textContent).toBe("Orders");
  });

  test("renames nothing for a group that does not exist", () => {
    const strip = stripOf(grouped());
    strip.startGroupRename("x");
    expect(document.querySelector(`.${CLASS.tabRename}`)).toBeNull();
  });
});
