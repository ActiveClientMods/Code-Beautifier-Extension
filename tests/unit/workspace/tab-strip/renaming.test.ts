import { describe, expect, test } from "bun:test";
import { CLASS } from "../../../../src/view/classes.ts";
import { asked, press, stripOf, tabElement, THREE, useTabStripPage } from "../../support/tab-strip.ts";
import { tab } from "../../support/workspace.ts";

useTabStripPage();

describe("renaming", () => {
  /**
   * Returns the input of the tab being renamed.
   *
   * @returns The input.
   * @throws When no tab is being renamed.
   */
  function renameInput(): HTMLInputElement {
    const input = document.querySelector(`.${CLASS.tabRename}`);
    if (!(input instanceof HTMLInputElement)) throw new Error("No tab is being renamed");
    return input;
  }

  test("F2 puts the name in a field, and Enter keeps the new one", () => {
    stripOf(THREE);
    press(tabElement("a"), "F2");
    const input = renameInput();
    expect(input.value).toBe("a.xml");
    expect(document.activeElement).toBe(input);
    input.value = "Order";
    press(input, "Enter");
    expect(asked).toEqual(["rename a Order"]);
    expect(document.querySelector(`.${CLASS.tabRename}`)).toBeNull();
    expect(document.activeElement).toBe(tabElement("a"));
  });

  test("starts from the name the tab was given", () => {
    stripOf({ tabs: [tab("a", { label: "Order" })], groups: [], activeId: "a" });
    tabElement("a").dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    expect(renameInput().value).toBe("Order");
  });

  test("Escape keeps the old name", () => {
    stripOf(THREE);
    press(tabElement("a"), "F2");
    renameInput().value = "Order";
    press(renameInput(), "Escape");
    expect(asked).toEqual([]);
    expect(tabElement("a").textContent).toBe("a.xml");
  });

  test("leaving the field keeps the new name", () => {
    stripOf(THREE);
    press(tabElement("a"), "F2");
    const input = renameInput();
    input.value = "Order";
    input.dispatchEvent(new FocusEvent("blur"));
    expect(asked).toEqual(["rename a Order"]);
  });

  test("keys typed in the field don't move between or close tabs", () => {
    stripOf(THREE);
    press(tabElement("a"), "F2");
    for (const key of ["Delete", "ArrowLeft", "Home", "End"]) press(renameInput(), key);
    expect(asked).toEqual([]);
  });

  test("keeps the field when the strip is drawn again", () => {
    const strip = stripOf(THREE);
    press(tabElement("a"), "F2");
    const input = renameInput();
    strip.render({ ...THREE, activeId: "b" });
    expect(renameInput()).toBe(input);
  });
});
