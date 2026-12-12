import { describe, expect, test } from "bun:test";
import { CLASS } from "../../../../src/view/classes.ts";
import type { TabMark } from "../../../../src/workspace/tab-strip/tab-elements.ts";
import { stripOf, tabElement, THREE, useTabStripPage } from "../../support/tab-strip.ts";
import { tab } from "../../support/workspace.ts";

useTabStripPage();

describe("drawing the tabs", () => {
  test("shows the tabs in order, the one in front selected and the only one in the keyboard's way", () => {
    stripOf(THREE);
    const tabs = Array.from(document.querySelectorAll<HTMLElement>(`.${CLASS.tab}`));
    expect(tabs.map((element) => element.textContent)).toEqual(["p.xml", "a.xml", "b.xml"]);
    expect(tabs.map((element) => element.getAttribute("aria-selected"))).toEqual(["false", "true", "false"]);
    expect(tabs.map((element) => element.tabIndex)).toEqual([-1, 0, -1]);
    expect(tabs.map((element) => element.getAttribute("role"))).toEqual(["tab", "tab", "tab"]);
    expect(tabs[1]?.getAttribute("aria-controls")).toBe("xb-panel-a");
    expect(document.querySelector(`.${CLASS.tabList}`)?.getAttribute("role")).toBe("tablist");
  });

  test("pins a tab without a close button, and gives the others one", () => {
    stripOf(THREE);
    expect(tabElement("p").dataset["pinned"]).toBe("true");
    expect(tabElement("p").querySelector(`.${CLASS.tabClose}`)).toBeNull();
    expect(tabElement("a").querySelector(`.${CLASS.tabClose}`)).not.toBeNull();
  });

  test("marks a tab whose file can't be read, but not one being read", () => {
    stripOf(
      THREE,
      new Map<string, TabMark>([
        ["a", "unreadable"],
        ["b", "loading"],
      ]),
    );
    expect(tabElement("a").dataset["mark"]).toBe("unreadable");
    expect(tabElement("a").querySelector(`.${CLASS.tabMark}`)).not.toBeNull();
    expect(tabElement("b").dataset["mark"]).toBe("loading");
    expect(tabElement("b").querySelector(`.${CLASS.tabMark}`)).toBeNull();
    expect(tabElement("p").dataset["mark"]).toBeUndefined();
  });

  test("marks a tab that shows a stored copy of its file, and says so in its tooltip", () => {
    stripOf(THREE, new Map<string, TabMark>([["a", "stored-copy"]]));
    expect(tabElement("a").dataset["mark"]).toBe("stored-copy");
    expect(tabElement("a").querySelector(`.${CLASS.tabMark}`)).not.toBeNull();
    expect(tabElement("a").title).toBe("a.xml\nC:/data/a.xml\nShows a stored copy");
  });

  test("tells where each file is in its tooltip, and why it can't be read", () => {
    stripOf(
      {
        tabs: [
          tab("p", { pinned: true, location: { kind: "url", url: "file:///C:/my%20data/p.xml" } }),
          tab("h", { location: { kind: "handle", key: "h" } }),
          tab("s", { location: { kind: "session" } }),
        ],
        groups: [],
        activeId: "p",
      },
      new Map<string, TabMark>([["p", "unreadable"]]),
    );
    expect(tabElement("p").title).toBe("p.xml\nC:/my data/p.xml\nPinned\np.xml can't be read");
    expect(tabElement("h").title).toBe("h.xml\nOpened from your computer");
    expect(tabElement("s").title).toContain("Kept until this page closes");
  });

  test("shows a comparison with its icon, the names of both files, and what it does in its tooltip", () => {
    stripOf({
      tabs: [
        tab("a"),
        tab("b"),
        {
          id: "x",
          name: "a.xml ↔ b.xml",
          location: { kind: "compare", leftId: "a", rightId: "b", layout: "split", text: "formatted" },
          pinned: false,
        },
      ],
      groups: [],
      activeId: "x",
    });
    expect(tabElement("x").querySelector(`.${CLASS.tabLabel}`)?.textContent).toBe("a.xml ↔ b.xml");
    expect(tabElement("x").querySelector(`.${CLASS.icon}`)).not.toBeNull();
    expect(tabElement("a").querySelector(`.${CLASS.tabLabel}`)?.previousElementSibling).toBeNull();
    expect(tabElement("x").title).toBe("a.xml ↔ b.xml\nCompares the files of two tabs");
  });

  test("tells tabs of files with the same name apart by their folders", () => {
    stripOf({
      tabs: [
        tab("1", { name: "invoice.xml", location: { kind: "url", url: "file:///C:/Temp/A/invoice.xml" } }),
        tab("2", { name: "invoice.xml", location: { kind: "url", url: "file:///C:/Temp/B/invoice.xml" } }),
      ],
      groups: [],
      activeId: "1",
    });
    expect(tabElement("1").textContent).toBe("invoice.xml · A");
    expect(tabElement("2").textContent).toBe("invoice.xml · B");
  });

  test("keeps the element of a tab when it is drawn again, and drops those of closed tabs", () => {
    const strip = stripOf(THREE);
    const element = tabElement("a");
    strip.render({ tabs: [tab("a"), tab("p", { pinned: true })], groups: [], activeId: "p" });
    expect(tabElement("a")).toBe(element);
    expect(document.getElementById("xb-tab-b")).toBeNull();
    expect(Array.from(document.querySelectorAll(`.${CLASS.tab}`), (each) => each.id)).toEqual(["xb-tab-a", "xb-tab-p"]);
  });

  test("keeps the keyboard in the strip when the focused tab closes", () => {
    const strip = stripOf(THREE);
    tabElement("b").focus();
    strip.render({ tabs: [tab("p", { pinned: true }), tab("a")], groups: [], activeId: "a" });
    expect(document.activeElement).toBe(tabElement("a"));
  });
});
