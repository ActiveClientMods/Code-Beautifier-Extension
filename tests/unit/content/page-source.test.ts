import { describe, expect, test } from "bun:test";
import { type PageSource, readPageSource } from "../../../src/content/page-source.ts";

/**
 * Reads what a page shows.
 *
 * @param address - The address of the page.
 * @param contentType - Its content type.
 * @returns What it shows.
 */
function read(address: string, contentType: string): PageSource | undefined {
  return readPageSource({ location: new URL(address), contentType } as unknown as Document);
}

describe("readPageSource", () => {
  test("knows a local file by its extension, and keeps its address without the hash", () => {
    const source = read("file:///C:/data/a%20b.json#standalone", "application/json");
    expect(source?.language.name).toBe("JSON");
    expect(source).toMatchObject({ url: "file:///C:/data/a%20b.json", name: "a b.json", isLocalFile: true });
    expect(read("file:///C:/data/notes.txt", "text/plain")).toBeUndefined();
  });

  test("knows a response by its content type, and keeps nothing of its address that can be secret", () => {
    const source = read("https://anna:pass@api.example.com:8443/v1/users?key=secret#token", "application/json");
    expect(source?.language.name).toBe("JSON");
    expect(source).toMatchObject({ url: "https://api.example.com:8443/v1/users", name: "users", isLocalFile: false });
    expect(read("https://example.com/a.json", "text/html")).toBeUndefined();
  });
});
