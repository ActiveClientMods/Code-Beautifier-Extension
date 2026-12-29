import { describe, expect, test } from "bun:test";
import { tabLabels } from "../../../../src/workspace/state/labels.ts";
import type { Tab } from "../../../../src/workspace/state/workspace.ts";
import { responseTab, tab } from "../../support/workspace.ts";

describe("tabLabels", () => {
  /**
   * Makes a tab of a file at an address.
   *
   * @param id - The tab's id.
   * @param url - The file's address.
   * @returns The tab.
   */
  const at = (id: string, url: string): Tab => ({
    id,
    name: decodeURIComponent(url.split("/").at(-1) ?? ""),
    location: { kind: "url", url },
    pinned: false,
  });

  test("shows each file's name when the names differ", () => {
    expect([...tabLabels([tab("a"), tab("b")]).values()]).toEqual(["a.xml", "b.xml"]);
  });

  test("adds the folder to names that are the same", () => {
    const labels = tabLabels([
      at("1", "file:///C:/Users/me/AppData/Local/Temp/A9_1/invoice.xml"),
      at("2", "file:///C:/Users/me/AppData/Local/Temp/A9_2/invoice.xml"),
      at("3", "file:///C:/orders/other.xml"),
    ]);
    expect([...labels.values()]).toEqual(["invoice.xml · A9_1", "invoice.xml · A9_2", "other.xml"]);
  });

  test("decodes the folder and names a drive's root by its letter", () => {
    const labels = tabLabels([at("1", "file:///C:/my%20files/a.xml"), at("2", "file:///D:/a.xml")]);
    expect([...labels.values()]).toEqual(["a.xml · my files", "a.xml · D:"]);
  });

  test("tells responses apart by their host, and by their time when they are from the same one", () => {
    const labels = tabLabels([
      responseTab("1", "https://api.example.com/v1/users", Date.UTC(2026, 0, 1, 10, 0, 5)),
      responseTab("2", "https://api.example.com/v1/users", Date.UTC(2026, 0, 1, 10, 0, 7)),
      responseTab("3", "http://localhost:8080/v1/users"),
      responseTab("4", "https://api.example.com/v1/orders"),
    ]);
    const [first, second, ...others] = labels.values();
    expect(first).toMatch(/^users · .*:00:05/);
    expect(second).toMatch(/^users · .*:00:07/);
    expect(others).toEqual(["users · localhost:8080", "orders"]);
  });

  test("numbers tabs whose names are still the same", () => {
    const labels = tabLabels([
      at("1", "file:///C:/Temp/invoice.xml"),
      at("2", "file:///C:/Temp/invoice.xml"),
      tab("3", { name: "invoice.xml", location: { kind: "session" } }),
      tab("4", { name: "invoice.xml", location: { kind: "handle", key: "k" } }),
    ]);
    expect([...labels.values()]).toEqual([
      "invoice.xml · Temp",
      "invoice.xml · Temp (2)",
      "invoice.xml",
      "invoice.xml (2)",
    ]);
  });

  test("shows the name a tab was given, numbered when two are the same", () => {
    const labels = tabLabels([tab("a", { label: "Order" }), tab("b", { label: "Order" }), tab("c")]);
    expect([...labels.values()]).toEqual(["Order", "Order (2)", "c.xml"]);
  });

  test("returns nothing for no tabs", () => {
    expect(tabLabels([]).size).toBe(0);
  });
});
