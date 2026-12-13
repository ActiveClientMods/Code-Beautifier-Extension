import { describe, expect, test } from "bun:test";
import { loadSettings, readUserSettings, saveUserSettings } from "../../../src/settings/stored-settings.ts";
import { DEFAULT_SETTINGS } from "../../../src/settings/settings.ts";

describe("stored settings", () => {
  test("keep valid values", () => {
    expect(readUserSettings({ copyIndent: "    ", longValueLength: 5000, openDepth: 2 })).toEqual({
      copyIndent: "    ",
      longValueLength: 5000,
      openDepth: 2,
    });
    expect(readUserSettings({ openDepth: "all" })).toEqual({ openDepth: "all" });
    expect(readUserSettings({ theme: "dark", wrapLines: false, stickyHeaderLines: 0 })).toEqual({
      theme: "dark",
      wrapLines: false,
      stickyHeaderLines: 0,
    });
    expect(readUserSettings({ rememberSearches: false, searchesPerFile: 50 })).toEqual({
      rememberSearches: false,
      searchesPerFile: 50,
    });
    expect(readUserSettings({ hideLongValues: true })).toEqual({ hideLongValues: true });
    expect(readUserSettings({ hideLongValues: false })).toEqual({ hideLongValues: false });
    expect(readUserSettings({ openFilesIn: "workspace" })).toEqual({ openFilesIn: "workspace" });
    expect(readUserSettings({ openFilesIn: "own-tab" })).toEqual({ openFilesIn: "own-tab" });
    expect(readUserSettings({ keepFileCopies: true })).toEqual({ keepFileCopies: true });
    expect(readUserSettings({ keepFileCopies: false })).toEqual({ keepFileCopies: false });
    for (const accent of ["violet", "blue", "teal", "green", "pink"] as const)
      expect(readUserSettings({ accent })).toEqual({ accent });
    for (const manyTabs of ["shrink", "scroll", "wrap"] as const)
      expect(readUserSettings({ manyTabs })).toEqual({ manyTabs });
    for (const logLevel of ["off", "error", "warning", "info", "debug", "trace"] as const)
      expect(readUserSettings({ logLevel })).toEqual({ logLevel });
    expect(readUserSettings({ logFullAddresses: true })).toEqual({ logFullAddresses: true });
  });

  test("leave out values that are not valid, so their defaults apply", () => {
    expect(readUserSettings({ copyIndent: " x ", longValueLength: 12, openDepth: 7 })).toEqual({});
    expect(readUserSettings({ longValueLength: 2500.5, openDepth: "2" })).toEqual({});
    expect(readUserSettings({ rememberSearches: "no", searchesPerFile: 1000 })).toEqual({});
    expect(readUserSettings({ theme: "blue", wrapLines: 1, stickyHeaderLines: 4 })).toEqual({});
    expect(readUserSettings({ hideLongValues: "yes" })).toEqual({});
    expect(readUserSettings({ hideLongValues: 1 })).toEqual({});
    expect(readUserSettings({ hideLongValues: null })).toEqual({});
    expect(readUserSettings({ openFilesIn: "tabs" })).toEqual({});
    expect(readUserSettings({ openFilesIn: "WORKSPACE" })).toEqual({});
    expect(readUserSettings({ openFilesIn: true })).toEqual({});
    expect(readUserSettings({ keepFileCopies: "on" })).toEqual({});
    expect(readUserSettings({ keepFileCopies: 0 })).toEqual({});
    expect(readUserSettings({ accent: "red" })).toEqual({});
    expect(readUserSettings({ accent: "Blue" })).toEqual({});
    expect(readUserSettings({ accent: "#336699" })).toEqual({});
    expect(readUserSettings({ manyTabs: "Wrap" })).toEqual({});
    expect(readUserSettings({ manyTabs: "rows" })).toEqual({});
    expect(readUserSettings({ manyTabs: 2 })).toEqual({});
    expect(readUserSettings({ manyTabs: null })).toEqual({});
    expect(readUserSettings({ logLevel: "fatal" })).toEqual({});
    expect(readUserSettings({ logLevel: "DEBUG" })).toEqual({});
    expect(readUserSettings({ logFullAddresses: "yes" })).toEqual({});
    expect(readUserSettings("settings")).toEqual({});
    expect(readUserSettings(undefined)).toEqual({});
  });

  test("are the defaults where storage cannot be read", async () => {
    expect(await loadSettings()).toEqual(DEFAULT_SETTINGS);
  });

  test("keep every change of quick saves in a row", async () => {
    let stored: Record<string, unknown> = {};
    // Each call answers in a later microtask, so quick calls overlap as they do in the browser
    const later = <T>(value: () => T): Promise<T> => Promise.resolve().then(value);
    const local = {
      get: () => later(() => ({ ...stored })),
      set: (items: Record<string, unknown>) =>
        later(() => {
          stored = { ...stored, ...items };
        }),
    };
    Object.assign(globalThis, { chrome: { storage: { local } } });
    try {
      await Promise.all([saveUserSettings({ copyIndent: "    " }), saveUserSettings({ openDepth: 1 })]);
      expect(readUserSettings(stored["settings"])).toEqual({ copyIndent: "    ", openDepth: 1 });
    } finally {
      Reflect.deleteProperty(globalThis, "chrome");
    }
  });
});
