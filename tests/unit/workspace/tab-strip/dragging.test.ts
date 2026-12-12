import { describe, expect, test } from "bun:test";
import { CLASS } from "../../../../src/view/classes.ts";
import type { Workspace } from "../../../../src/workspace/state/workspace.ts";
import { asked, stripOf, tabElement, THREE, useTabStripPage } from "../../support/tab-strip.ts";
import { tab } from "../../support/workspace.ts";

useTabStripPage();

describe("dragging", () => {
  /**
   * Gives each tab a box 100 pixels wide, side by side, as the browser would lay them out.
   *
   * @param ids - The ids of the tabs, in order.
   */
  function layOut(ids: readonly string[]): void {
    ids.forEach((id, index) => {
      tabElement(id).getBoundingClientRect = () => new DOMRect(index * 100, 0, 100, 32);
    });
  }

  /**
   * Makes a drag event. happy-dom drops `dataTransfer`, `clientX` and `clientY` from the init, so they are set on the event.
   *
   * @param type - The event's type.
   * @param data - What is dragged.
   * @param x - Where the pointer is, in pixels from the left.
   * @param y - Where the pointer is, in pixels from the top.
   * @returns The event.
   */
  function dragEvent(type: string, data: DataTransfer, x = 0, y = 0): DragEvent {
    const event = new DragEvent(type, { bubbles: true, cancelable: true });
    Object.defineProperty(event, "dataTransfer", { value: data });
    Object.defineProperty(event, "clientX", { value: x });
    Object.defineProperty(event, "clientY", { value: y });
    return event;
  }

  /**
   * Drags a tab and drops it at a place.
   *
   * @param id - The tab's id.
   * @param x - Where it is dropped, in pixels from the left.
   * @param y - Where it is dropped, in pixels from the top.
   */
  function drag(id: string, x: number, y = 0): void {
    const data = new DataTransfer();
    tabElement(id).dispatchEvent(dragEvent("dragstart", data));
    const list = document.querySelector(`.${CLASS.tabList}`);
    list?.dispatchEvent(dragEvent("dragover", data, x, y));
    list?.dispatchEvent(dragEvent("drop", data, x, y));
    tabElement(id).dispatchEvent(dragEvent("dragend", data));
  }

  test("drops a tab before the tab whose middle is right of the pointer", () => {
    stripOf(THREE);
    layOut(["p", "a", "b"]);
    drag("b", 120);
    drag("p", 160);
    expect(asked).toEqual(["move b 1", "move p 1"]);
  });

  test("drops a tab at the end when the pointer is right of every middle", () => {
    stripOf(THREE);
    layOut(["p", "a", "b"]);
    drag("a", 290);
    expect(asked).toEqual(["move a 2"]);
  });

  test("clears the line that showed where the tab would go", () => {
    stripOf(THREE);
    layOut(["p", "a", "b"]);
    drag("b", 120);
    expect(document.querySelectorAll(`.${CLASS.dropBefore}, .${CLASS.dropAfter}, .${CLASS.tabDragged}`)).toHaveLength(
      0,
    );
  });

  describe("in more rows", () => {
    const FIVE: Workspace = { tabs: ["a", "b", "c", "d", "e"].map((id) => tab(id)), groups: [], activeId: "a" };

    /** Lays out a, b and c in the first row and d and e in the second, 34 pixels lower. */
    function layOutRows(): void {
      FIVE.tabs.forEach(({ id }, index) => {
        tabElement(id).getBoundingClientRect = () =>
          new DOMRect((index % 3) * 100, Math.floor(index / 3) * 34, 100, 32);
      });
    }

    test("drops a tab into the row under the pointer", () => {
      stripOf(FIVE);
      layOutRows();
      drag("a", 60, 40);
      drag("e", 120, 10);
      expect(asked).toEqual(["move a 3", "move e 1"]);
    });

    test("drops a tab right of a row's last tab before the first tab of the next row", () => {
      stripOf(FIVE);
      layOutRows();
      drag("e", 290, 10);
      expect(asked).toEqual(["move e 3"]);
    });

    test("shows the line after the row's last tab, not before the next row's first one", () => {
      stripOf(FIVE);
      layOutRows();
      const data = new DataTransfer();
      tabElement("e").dispatchEvent(dragEvent("dragstart", data));
      document.querySelector(`.${CLASS.tabList}`)?.dispatchEvent(dragEvent("dragover", data, 290, 10));
      expect(tabElement("c").classList.contains(CLASS.dropAfter)).toBe(true);
      expect(document.querySelectorAll(`.${CLASS.dropBefore}`)).toHaveLength(0);
    });

    test("a pointer between two rows drops into the upper one, and above all rows into the first", () => {
      stripOf(FIVE);
      layOutRows();
      drag("e", 120, 33);
      drag("e", 20, -10);
      expect(asked).toEqual(["move e 1", "move e 0"]);
    });

    test("a pointer below the last row drops into it", () => {
      stripOf(FIVE);
      layOutRows();
      drag("a", 290, 80);
      expect(asked).toEqual(["move a 4"]);
    });
  });

  describe("with groups", () => {
    const GROUPED: Workspace = {
      tabs: [tab("a", { groupId: "g" }), tab("b", { groupId: "g" }), tab("c"), tab("d")],
      groups: [{ id: "g", name: "Orders", color: "blue", pinned: false, collapsed: false }],
      activeId: "c",
    };

    /**
     * Returns the chip of the group.
     *
     * @returns The chip.
     * @throws When no tab carries a chip.
     */
    function chip(): HTMLElement {
      const element = document.querySelector<HTMLElement>(`.${CLASS.groupChip}`);
      if (!element) throw new Error("No chip");
      return element;
    }

    /**
     * Drags something and drops it onto an element, at a place.
     *
     * @param from - What is dragged: a tab, or a chip.
     * @param onto - Where it is dropped.
     * @param x - Where it is dropped, in pixels from the left.
     */
    function dragOnto(from: Element, onto: Element, x: number): void {
      const data = new DataTransfer();
      from.dispatchEvent(dragEvent("dragstart", data));
      onto.dispatchEvent(dragEvent("dragover", data, x));
      onto.dispatchEvent(dragEvent("drop", data, x));
      from.dispatchEvent(dragEvent("dragend", data));
    }

    test("a tab dropped on a chip joins the group", () => {
      stripOf(GROUPED);
      layOut(["a", "b", "c", "d"]);
      dragOnto(tabElement("d"), chip(), 20);
      expect(asked).toEqual(["add d to g"]);
    });

    test("a tab of the group dropped on its own chip only moves", () => {
      stripOf(GROUPED);
      layOut(["a", "b", "c", "d"]);
      dragOnto(tabElement("b"), chip(), 20);
      expect(asked).toEqual(["move b 0"]);
    });

    test("marks the group a tab would join while it is dragged over the chip", () => {
      stripOf(GROUPED);
      layOut(["a", "b", "c", "d"]);
      const data = new DataTransfer();
      tabElement("d").dispatchEvent(dragEvent("dragstart", data));
      chip().dispatchEvent(dragEvent("dragover", data, 20));
      expect(tabElement("a").classList.contains(CLASS.dropInto)).toBe(true);
      expect(tabElement("b").classList.contains(CLASS.dropInto)).toBe(false);
      expect(document.querySelectorAll(`.${CLASS.dropBefore}`)).toHaveLength(0);
      tabElement("d").dispatchEvent(dragEvent("dragend", data));
      expect(tabElement("a").classList.contains(CLASS.dropInto)).toBe(false);
    });

    test("the chip drags the group with its tabs", () => {
      stripOf(GROUPED);
      layOut(["a", "b", "c", "d"]);
      const list = document.querySelector(`.${CLASS.tabList}`) ?? document.body;
      dragOnto(chip(), list, 390);
      expect(asked).toEqual(["move group g 2"]);
    });

    test("a group dropped onto itself stays", () => {
      stripOf(GROUPED);
      layOut(["a", "b", "c", "d"]);
      const list = document.querySelector(`.${CLASS.tabList}`) ?? document.body;
      dragOnto(chip(), list, 160);
      expect(asked).toEqual([]);
    });

    test("shows the line after the last tab that is not hidden", () => {
      stripOf({
        tabs: [tab("c"), tab("a", { groupId: "g" }), tab("b", { groupId: "g" })],
        groups: [{ id: "g", name: "Orders", color: "blue", pinned: false, collapsed: true }],
        activeId: "c",
      });
      layOut(["c", "a"]);
      const data = new DataTransfer();
      tabElement("c").dispatchEvent(dragEvent("dragstart", data));
      document.querySelector(`.${CLASS.tabList}`)?.dispatchEvent(dragEvent("dragover", data, 290));
      expect(tabElement("a").classList.contains(CLASS.dropAfter)).toBe(true);
      expect(tabElement("b").classList.contains(CLASS.dropAfter)).toBe(false);
    });
  });
});
