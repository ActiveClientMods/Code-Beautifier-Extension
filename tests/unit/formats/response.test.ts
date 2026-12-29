import { describe, expect, test } from "bun:test";
import { LANGUAGES, languageOf } from "../../../src/formats/languages.ts";
import { formatOfResponse } from "../../../src/formats/response.ts";

/**
 * Tells the format of a response from an example address.
 *
 * @param contentType - The content type.
 * @param path - The path of the address.
 * @returns The format.
 */
function formatOf(contentType: string, path = "/v1/users"): string | undefined {
  return formatOfResponse(contentType, new URL(`https://api.example.com${path}`));
}

describe("formatOfResponse", () => {
  test("knows the content types of each format", () => {
    for (const type of ["application/json", "text/json", "application/problem+json", "application/vnd.api+json"]) {
      expect(formatOf(type)).toBe("json");
    }
    for (const type of ["application/xml", "text/xml"]) expect(formatOf(type)).toBe("xml");
    for (const type of ["application/yaml", "application/x-yaml", "text/yaml", "text/x-yaml"]) {
      expect(formatOf(type)).toBe("yaml");
    }
  });

  test("ignores parameters, case and spaces", () => {
    expect(formatOf("Application/JSON; charset=utf-8")).toBe("json");
    expect(formatOf(" text/xml ;charset=iso-8859-1")).toBe("xml");
  });

  test("leaves pages, pictures and other files to the browser", () => {
    for (const type of ["text/html", "application/xhtml+xml", "image/svg+xml", "application/pdf", "text/csv", ""]) {
      expect(formatOf(type, "/data.json")).toBeUndefined();
    }
  });

  test("goes by the end of the path for plain text, not of the query", () => {
    expect(formatOf("text/plain", "/raw/package.json")).toBe("json");
    expect(formatOf("text/plain", "/raw/CONFIG.YML?token=a.b")).toBe("yml");
    expect(formatOf("text/plain", "/raw/notes.txt")).toBeUndefined();
    expect(formatOf("text/plain", "/raw?file=a.json")).toBeUndefined();
    expect(formatOf("text/plain", "/")).toBeUndefined();
  });

  test("knows only pages from web servers", () => {
    for (const address of ["file:///C:/a.json", "chrome-extension://abc/a.json", "data:application/json,{}"]) {
      expect(formatOfResponse("application/json", new URL(address))).toBeUndefined();
    }
  });

  test("names each format by a file extension a language opens, and knows all of them", () => {
    for (const extension of LANGUAGES.flatMap((language) => language.extensions)) {
      expect(formatOf("text/plain", `/a.${extension}`)).toBe(extension);
    }
    for (const type of ["application/json", "application/xml", "text/yaml"]) {
      expect(languageOf(`.${formatOf(type) ?? ""}`)).toBeDefined();
    }
  });
});
