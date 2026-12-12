import { describe, expect, test } from "bun:test";
import { asked, press, stripOf, tabElement, THREE, useTabStripPage } from "../../support/tab-strip.ts";

useTabStripPage();

describe("the keyboard", () => {
  test("the arrow keys go to the next or previous tab, around the ends", () => {
    stripOf(THREE);
    expect(press(tabElement("a"), "ArrowRight")).toBe(true);
    press(tabElement("a"), "ArrowLeft");
    press(tabElement("b"), "ArrowRight");
    press(tabElement("p"), "ArrowLeft");
    expect(asked).toEqual(["activate b", "activate p", "activate p", "activate b"]);
  });

  test("Home and End go to the first and the last tab", () => {
    stripOf(THREE);
    press(tabElement("a"), "End");
    press(tabElement("a"), "Home");
    expect(asked).toEqual(["activate b", "activate p"]);
  });

  test("Delete closes, Enter brings to the front, Shift+F10 and the menu key open the menu", () => {
    stripOf(THREE);
    press(tabElement("b"), "Delete");
    press(tabElement("b"), "Enter");
    press(tabElement("b"), "F10", { shiftKey: true });
    press(tabElement("b"), "ContextMenu");
    expect(asked).toEqual(["close b", "activate b", "menu b element", "menu b element"]);
  });

  test("Ctrl+Shift with an arrow moves the tab", () => {
    stripOf(THREE);
    press(tabElement("b"), "ArrowLeft", { ctrlKey: true, shiftKey: true });
    press(tabElement("a"), "ArrowRight", { ctrlKey: true, shiftKey: true });
    expect(asked).toEqual(["move b 1", "move a 2"]);
  });

  test("other keys are left alone", () => {
    stripOf(THREE);
    expect(press(tabElement("a"), "x")).toBe(false);
    expect(press(tabElement("a"), "F10")).toBe(false);
    expect(asked).toEqual([]);
  });
});
