import { describe, expect, test } from "bun:test";
import { CLASS } from "../../../../src/view/classes.ts";
import type { Workspace } from "../../../../src/workspace/state/workspace.ts";
import { TabStrip } from "../../../../src/workspace/tab-strip/tab-strip.ts";
import { actions, stripOf, tabElement, useTabStripPage } from "../../support/tab-strip.ts";
import { tab } from "../../support/workspace.ts";

useTabStripPage();

describe("many tabs", () => {
  const SIX: Workspace = { tabs: ["a", "b", "c", "d", "e", "f"].map((id) => tab(id)), groups: [], activeId: "a" };

  /**
   * Returns the row of tabs.
   *
   * @returns The element of the tab list.
   * @throws When the strip is not on the page.
   */
  function list(): HTMLElement {
    const element = document.querySelector<HTMLElement>(`.${CLASS.tabList}`);
    if (!element) throw new Error("No tab list");
    return element;
  }

  /**
   * Gives the row a box and a width of its tabs, as the browser would lay them out, with tabs 100 pixels wide.
   *
   * @param width - How wide the row is.
   * @param tabs - How many tabs it holds.
   */
  function layOut(width: number, tabs: number): void {
    const row = list();
    Object.defineProperty(row, "clientWidth", { value: width, configurable: true });
    Object.defineProperty(row, "scrollWidth", { value: Math.max(width, tabs * 100), configurable: true });
    row.getBoundingClientRect = () => new DOMRect(0, 0, width, 32);
    SIX.tabs.forEach(({ id }, index) => {
      tabElement(id).getBoundingClientRect = () => new DOMRect(index * 100 - row.scrollLeft, 0, 100, 32);
    });
  }

  /**
   * Turns the mouse wheel over the row of tabs. happy-dom drops `ctrlKey` and `shiftKey` from the init, so they are set on the event.
   *
   * @param init - How far and how it turns.
   * @returns Whether the strip handled it.
   */
  function wheel(init: WheelEventInit): boolean {
    const event = new WheelEvent("wheel", { bubbles: true, cancelable: true, ...init });
    Object.defineProperty(event, "ctrlKey", { value: init.ctrlKey ?? false });
    Object.defineProperty(event, "shiftKey", { value: init.shiftKey ?? false });
    tabElement("b").dispatchEvent(event);
    return event.defaultPrevented;
  }

  test("the strip carries the chosen way", () => {
    const strip = stripOf(SIX);
    expect(strip.element.dataset["manyTabs"]).toBeUndefined();
    for (const mode of ["scroll", "wrap", "shrink"] as const) {
      strip.setManyTabs(mode);
      expect(strip.element.dataset["manyTabs"]).toBe(mode);
    }
  });

  test("the mouse wheel scrolls a row that doesn't fit sideways", () => {
    stripOf(SIX);
    layOut(250, 6);
    expect(wheel({ deltaY: 100 })).toBe(true);
    expect(list().scrollLeft).toBe(100);
    expect(wheel({ deltaY: -60 })).toBe(true);
    expect(list().scrollLeft).toBe(40);
  });

  test("the mouse wheel scrolls by lines and pages", () => {
    stripOf(SIX);
    layOut(250, 6);
    wheel({ deltaY: 3, deltaMode: 1 });
    expect(list().scrollLeft).toBe(120);
    wheel({ deltaY: -1, deltaMode: 2 });
    expect(list().scrollLeft).toBe(-130);
  });

  test("the mouse wheel is left to the browser when the row fits", () => {
    stripOf(SIX);
    layOut(800, 6);
    expect(wheel({ deltaY: 100 })).toBe(false);
    expect(list().scrollLeft).toBe(0);
  });

  test("zooming, Shift and scrolling sideways are left to the browser", () => {
    stripOf(SIX);
    layOut(250, 6);
    expect(wheel({ deltaY: 100, ctrlKey: true })).toBe(false);
    expect(wheel({ deltaY: 100, shiftKey: true })).toBe(false);
    expect(wheel({ deltaX: 40, deltaY: 10 })).toBe(false);
    expect(wheel({ deltaY: 0 })).toBe(false);
    expect(list().scrollLeft).toBe(0);
  });

  test("brings a tab that comes to the front into view", () => {
    const strip = stripOf(SIX);
    layOut(250, 6);
    strip.render({ ...SIX, activeId: "e" });
    expect(list().scrollLeft).toBe(250);
    strip.render({ ...SIX, activeId: "b" });
    expect(list().scrollLeft).toBe(100);
  });

  test("a tab wider than the row is brought into view from its start", () => {
    const strip = stripOf(SIX);
    layOut(60, 6);
    strip.render({ ...SIX, activeId: "c" });
    expect(list().scrollLeft).toBe(200);
  });

  test("leaves the row where the user scrolled it while the same tab stays in front", () => {
    const strip = stripOf(SIX);
    layOut(250, 6);
    strip.render({ ...SIX, activeId: "e" });
    list().scrollLeft = 0;
    strip.render({ ...SIX, activeId: "e" });
    expect(list().scrollLeft).toBe(0);
  });

  test("brings the tab in front into view when the way changes", () => {
    const strip = stripOf(SIX);
    layOut(250, 6);
    strip.render({ ...SIX, activeId: "f" });
    list().scrollLeft = 0;
    strip.setManyTabs("scroll");
    expect(list().scrollLeft).toBe(350);
  });

  test("brings the tab in front into view once the strip is on the page", () => {
    const strip = new TabStrip(actions);
    strip.render({ ...SIX, activeId: "f" });
    document.body.appendChild(strip.element);
    layOut(250, 6);
    strip.render({ ...SIX, activeId: "f" });
    expect(list().scrollLeft).toBe(350);
  });
});
