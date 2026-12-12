import { describe, expect, test } from "bun:test";
import { CLASS } from "../../../../src/view/classes.ts";
import { ACTION, actionSelector } from "../../../../src/view/actions.ts";
import { asked, stripOf, tabElement, THREE, useTabStripPage } from "../../support/tab-strip.ts";

useTabStripPage();

describe("the pointer", () => {
  test("a click brings a tab to the front", () => {
    stripOf(THREE);
    tabElement("b")
      .querySelector(`.${CLASS.tabLabel}`)
      ?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(asked).toEqual(["activate b"]);
  });

  test("the close button closes the tab without bringing it to the front", () => {
    stripOf(THREE);
    tabElement("b").querySelector<HTMLElement>(`.${CLASS.tabClose}`)?.click();
    expect(asked).toEqual(["close b"]);
  });

  test("the more button opens the tab's menu under it", () => {
    stripOf(THREE);
    tabElement("a").querySelector<HTMLElement>(`.${CLASS.tabMore}`)?.click();
    expect(asked).toEqual(["menu a element"]);
  });

  test("a middle click closes a tab", () => {
    stripOf(THREE);
    tabElement("p").dispatchEvent(new MouseEvent("auxclick", { button: 1, bubbles: true }));
    tabElement("a").dispatchEvent(new MouseEvent("auxclick", { button: 2, bubbles: true }));
    expect(asked).toEqual(["close p"]);
  });

  test("a right click opens the tab's menu where the pointer is", () => {
    stripOf(THREE);
    const event = new MouseEvent("contextmenu", { clientX: 40, clientY: 12, bubbles: true, cancelable: true });
    tabElement("b").dispatchEvent(event);
    expect(asked).toEqual(["menu b 40,12"]);
    expect(event.defaultPrevented).toBe(true);
  });

  test("+ asks for files", () => {
    stripOf(THREE);
    document.querySelector<HTMLElement>(actionSelector(ACTION.openFiles))?.click();
    expect(asked).toEqual(["add"]);
  });
});
