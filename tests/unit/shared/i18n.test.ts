import { describe, expect, test } from "bun:test";
import en from "../../../messages/en.json";
import de from "../../../messages/de.json";
import { LANGUAGE_CHOICES, useLanguage } from "../../../src/shared/i18n.ts";
import { m } from "../../../src/paraglide/messages.js";
import { readUserSettings } from "../../../src/settings/stored-settings.ts";

describe("messages", () => {
  test("every language has every message", () => {
    expect(Object.keys(de).sort()).toEqual(Object.keys(en).sort());
  });

  test("counts pick the singular or the plural and group digits", () => {
    expect<string>(m.fileStats({ count: 1, depth: 2, kind: "element" }, { locale: "en" })).toBe("1 element · depth 2");
    expect<string>(m.fileStats({ count: 24_449, depth: 4, kind: "entry" }, { locale: "en" })).toBe(
      "24,449 entries · depth 4",
    );
    expect<string>(m.fileStats({ count: 24_449, depth: 4, kind: "value" }, { locale: "de" })).toBe(
      "24.449 Werte · Tiefe 4",
    );
  });

  test("words follow what an entry is called", () => {
    expect<string>(m.copyEntry({ kind: "element" }, { locale: "de" })).toBe("Element kopieren");
    expect<string>(m.copyEntry({ kind: "entry" }, { locale: "de" })).toBe("Eintrag kopieren");
    expect<string>(m.selectCrumb({ kind: "value" }, { locale: "en" })).toBe("Select this value");
  });

  test("sizes are rounded as the language writes numbers", () => {
    expect<string>(m.moreMegabytes({ size: 1.43 }, { locale: "en" })).toBe("1.4 MB more");
    expect<string>(m.moreMegabytes({ size: 1.43 }, { locale: "de" })).toBe("1,4 MB mehr");
    expect<string>(m.moreKilobytes({ size: 52.4 }, { locale: "en" })).toBe("52 KB more");
  });
});

describe("language setting", () => {
  test("a chosen language wins over the browser's", () => {
    useLanguage("de");
    expect<string>(m.copy()).toBe("Kopieren");
    expect(document.documentElement.lang).toBe("de");
    useLanguage("auto");
    expect<string>(m.copy()).toBe("Copy");
  });

  test("Browser follows the language the browser is shown in", () => {
    const global = globalThis as { chrome?: unknown };
    global.chrome = { i18n: { getUILanguage: () => "de-AT" } };
    try {
      useLanguage("auto");
      expect<string>(m.copy()).toBe("Kopieren");
      global.chrome = { i18n: { getUILanguage: () => "fr-FR" } };
      expect<string>(m.copy()).toBe("Copy");
    } finally {
      delete global.chrome;
    }
  });

  test("only known languages are read from storage", () => {
    expect(LANGUAGE_CHOICES).toEqual(["auto", "en", "de"]);
    expect(readUserSettings({ language: "de" })).toEqual({ language: "de" });
    expect(readUserSettings({ language: "xx" })).toEqual({});
  });
});
