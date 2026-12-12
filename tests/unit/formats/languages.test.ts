import { describe, expect, test } from "bun:test";
import { LANGUAGES, languageOf } from "../../../src/formats/languages.ts";
import manifest from "../../../src/manifest.json";

const matches = manifest.content_scripts.flatMap((script) => script.matches);

describe("languages", () => {
  test("the manifest runs the extension on every file extension a language opens", () => {
    for (const extension of LANGUAGES.flatMap((language) => language.extensions)) {
      expect(matches).toContain(`file:///*.${extension}`);
      expect(matches).toContain(`file:///*.${extension.toUpperCase()}`);
    }
  });

  test("every file the manifest runs on has a language", () => {
    for (const match of matches) expect(languageOf(match.replace("file:///*", "/C:/data/file"))).toBeDefined();
  });

  test("picks the language by the extension, in any case", () => {
    expect(languageOf("/C:/data/invoice.xml")?.name).toBe("XML");
    expect(languageOf("/C:/data/INVOICE.XML")?.name).toBe("XML");
    expect(languageOf("/C:/data/notes.txt")).toBeUndefined();
    expect(languageOf("/C:/data.xml/notes")).toBeUndefined();
  });
});
