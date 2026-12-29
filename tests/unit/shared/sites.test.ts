import { describe, expect, test } from "bun:test";
import { patternOf, readAllowedSites, readSite } from "../../../src/shared/sites.ts";

describe("readSite", () => {
  test("reads a host, with or without a port, and a whole address", () => {
    expect(readSite("api.example.com")).toBe("api.example.com");
    expect(readSite("  API.Example.com ")).toBe("api.example.com");
    expect(readSite("localhost:8080")).toBe("localhost");
    expect(readSite("intranet")).toBe("intranet");
    expect(readSite("192.168.0.1:3000/health")).toBe("192.168.0.1");
    expect(readSite("https://anna:pass@api.example.com:8443/v1/users?key=secret#top")).toBe("api.example.com");
  });

  test("reads all hosts under a name", () => {
    expect(readSite("*.example.com")).toBe("*.example.com");
  });

  test("refuses what names no website, and what stands for every one", () => {
    for (const text of [
      "",
      " ",
      "no site",
      "file:///C:/a.json",
      "ftp://example.com",
      "*",
      "*://*/*",
      "a.*.com",
      "https://",
    ]) {
      expect(readSite(text)).toBeUndefined();
    }
  });
});

describe("readAllowedSites", () => {
  test("lists each website once, with every pattern the browser has for it", () => {
    const allowed = readAllowedSites([
      "file:///*",
      patternOf("localhost"),
      "https://api.example.com/*",
      patternOf("api.example.com"),
      "file:///*.xml",
    ]);
    expect([...allowed.sites]).toEqual([
      ["api.example.com", ["*://api.example.com/*", "https://api.example.com/*"]],
      ["localhost", ["*://localhost/*"]],
    ]);
    expect(allowed.isEverywhere).toBe(false);
    expect(allowed.patterns).toHaveLength(3);
  });

  test("knows every website, however the browser writes it, and keeps the single ones", () => {
    for (const every of ["*://*/*", "https://*/*", "<all_urls>"]) {
      const allowed = readAllowedSites([every, patternOf("localhost"), "file:///*"]);
      expect(allowed.isEverywhere).toBe(true);
      expect([...allowed.sites.keys()]).toEqual(["localhost"]);
      expect(allowed.patterns).toEqual([every, "*://localhost/*"]);
    }
  });

  test("allows none with permission for local files alone", () => {
    const allowed = readAllowedSites(["file:///*"]);
    expect(allowed.patterns).toEqual([]);
    expect(allowed.isEverywhere).toBe(false);
  });
});
