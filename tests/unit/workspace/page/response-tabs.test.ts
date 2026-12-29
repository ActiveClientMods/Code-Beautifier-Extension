import { describe, expect, test } from "bun:test";
import { OPEN_IN_WORKSPACE, type OpenRequest } from "../../../../src/shared/messages.ts";
import { languageOfTab, responseTabFor, sameResponse } from "../../../../src/workspace/page/response-tabs.ts";
import { responseTab, tab } from "../../support/workspace.ts";

/** A request to open a response. */
const REQUEST: OpenRequest = {
  type: OPEN_IN_WORKSPACE,
  url: "https://api.example.com/v1/users",
  name: "users",
  text: "[]",
  response: { language: "JSON", takenAt: 5, isRebuilt: false },
};

describe("responseTabFor", () => {
  test("makes a tab that knows the response's address, language and time", () => {
    const { id, ...made } = responseTabFor(REQUEST) ?? tab("none");
    expect(id).not.toBe("");
    expect(made).toEqual({
      name: "users",
      location: { kind: "response", url: REQUEST.url, language: "JSON", takenAt: 5, isRebuilt: false },
      pinned: false,
    });
  });

  test("makes none for a file, or for a language no tab shows", () => {
    const file = { type: OPEN_IN_WORKSPACE, url: "file:///C:/data/a.json", name: "a.json" } as const;
    expect(responseTabFor(file)).toBeUndefined();
    expect(responseTabFor({ ...REQUEST, response: { language: "CSV", takenAt: 5, isRebuilt: false } })).toBeUndefined();
  });
});

describe("languageOfTab", () => {
  test("goes by the content type of a response and by the name of a file", () => {
    expect(languageOfTab(responseTab("1", "https://api.example.com/feed.xml"))?.name).toBe("JSON");
    expect(languageOfTab(tab("invoice"))?.name).toBe("XML");
  });
});

describe("sameResponse", () => {
  test("finds the tab of the same response, not of the same address at another time", () => {
    const open = [tab("a"), responseTab("b", REQUEST.url, 1), responseTab("c", REQUEST.url, 5)];
    expect(sameResponse(open, responseTab("new", REQUEST.url, 5))?.id).toBe("c");
    expect(sameResponse(open, responseTab("new", REQUEST.url, 6))).toBeUndefined();
    expect(sameResponse(open, tab("a"))).toBeUndefined();
  });
});
