import { describe, expect, test } from "bun:test";
import {
  FOCUS_WORKSPACE,
  isFocusRequest,
  isMessageLike,
  OPEN_IN_WORKSPACE,
  type OpenRequest,
  opensInWorkspace,
  readFileAddress,
  readOpenRequest,
  STANDALONE_HASH,
  WORKSPACE_STARTED,
} from "../../../src/shared/messages.ts";
import manifest from "../../../src/manifest.json";

/** A well-formed request to open a file. */
const REQUEST: OpenRequest = { type: OPEN_IN_WORKSPACE, url: "file:///C:/Temp/invoice.xml", name: "invoice.xml" };

describe("isFocusRequest", () => {
  test("knows the request to bring the workspace to the front, also after it was sent", () => {
    expect(isFocusRequest(FOCUS_WORKSPACE)).toBe(true);
    expect(isFocusRequest(JSON.parse(JSON.stringify(FOCUS_WORKSPACE)))).toBe(true);
  });

  test("ignores other messages", () => {
    for (const message of [null, undefined, "focus-workspace", {}, { kind: "focus-workspace" }, WORKSPACE_STARTED]) {
      expect(isFocusRequest(message)).toBe(false);
    }
    expect(isFocusRequest(REQUEST)).toBe(false);
  });
});

describe("isMessageLike", () => {
  test("tells messages apart by their type", () => {
    expect(isMessageLike({ type: "workspace-started" }, WORKSPACE_STARTED)).toBe(true);
    expect(isMessageLike(FOCUS_WORKSPACE, WORKSPACE_STARTED)).toBe(false);
    expect(isMessageLike(42, WORKSPACE_STARTED)).toBe(false);
  });
});

describe("readOpenRequest", () => {
  test("reads a request for a local file, with or without its text", () => {
    expect(readOpenRequest(REQUEST)).toEqual(REQUEST);
    expect(readOpenRequest({ ...REQUEST, text: "<a/>" })).toEqual({ ...REQUEST, text: "<a/>" });
    expect(readOpenRequest({ ...REQUEST, text: "" })).toEqual({ ...REQUEST, text: "" });
  });

  test("keeps only what a request has", () => {
    expect(readOpenRequest({ ...REQUEST, extra: "x", text: undefined })).toEqual(REQUEST);
  });

  test("refuses files that are not local", () => {
    for (const url of [
      "http://example.com/a.xml",
      "https://example.com/a.xml",
      "javascript:alert(1)",
      "FILE:/a.xml",
      "",
    ]) {
      expect(readOpenRequest({ ...REQUEST, url })).toBeUndefined();
    }
  });

  test("reads a request for a response only with its text and details", () => {
    const request: OpenRequest = {
      type: OPEN_IN_WORKSPACE,
      url: "https://api.example.com/v1/users",
      name: "users",
      text: "[]",
      response: { language: "JSON", takenAt: 1_700_000_000_000, isRebuilt: false },
    };
    expect(readOpenRequest(JSON.parse(JSON.stringify(request)))).toEqual(request);
    for (const message of [
      { ...request, text: undefined },
      { ...request, response: undefined },
      { ...request, response: { language: "JSON" } },
      { ...request, response: { language: "", takenAt: 1 } },
      { ...request, url: `${request.url}?key=secret` },
      { ...request, url: `${request.url}#top` },
      { ...request, url: "ftp://example.com/users" },
    ]) {
      expect(readOpenRequest(message)).toBeUndefined();
    }
  });

  test("leaves details of a response out of a request for a file", () => {
    const response = { language: "JSON", takenAt: 1, isRebuilt: false };
    expect(readOpenRequest({ ...REQUEST, response })).toEqual(REQUEST);
  });

  test("refuses an address with a hash, which the content script never sends", () => {
    expect(readOpenRequest({ ...REQUEST, url: `${REQUEST.url}${STANDALONE_HASH}` })).toBeUndefined();
  });

  test("refuses missing or wrongly typed fields", () => {
    const { url, name } = REQUEST;
    for (const message of [
      { type: OPEN_IN_WORKSPACE, name },
      { type: OPEN_IN_WORKSPACE, url },
      { url, name },
      { ...REQUEST, type: "open" },
      { ...REQUEST, url: 42 },
      { ...REQUEST, name: null },
      { ...REQUEST, name: "   " },
      { ...REQUEST, text: 42 },
      { ...REQUEST, text: null },
      { ...REQUEST, text: ["<a/>"] },
    ]) {
      expect(readOpenRequest(message)).toBeUndefined();
    }
  });

  test("refuses what is not a message", () => {
    for (const message of [null, undefined, "open-in-workspace", 1, [REQUEST]]) {
      expect(readOpenRequest(message)).toBeUndefined();
    }
  });
});

describe("opensInWorkspace", () => {
  test("sends files to the workspace only when the settings say so, outside private windows", () => {
    expect(opensInWorkspace("workspace", false, "", false)).toBe(true);
    expect(opensInWorkspace("workspace", false, "#top", false)).toBe(true);
    expect(opensInWorkspace("own-tab", false, "", false)).toBe(false);
    expect(opensInWorkspace("workspace", true, "", false)).toBe(false);
    expect(opensInWorkspace("own-tab", true, "", false)).toBe(false);
  });

  test("leaves a file the workspace opened in a tab of its own where it is", () => {
    expect(opensInWorkspace("workspace", false, STANDALONE_HASH, false)).toBe(false);
    expect(opensInWorkspace("own-tab", false, STANDALONE_HASH, false)).toBe(false);
  });

  test("leaves a file reached with Back or Forward where it is", () => {
    expect(opensInWorkspace("workspace", false, "", true)).toBe(false);
    expect(opensInWorkspace("own-tab", false, "", true)).toBe(false);
  });
});

describe("readFileAddress", () => {
  const matches = manifest.content_scripts.flatMap((script) => script.matches);

  test("reads the file a tab opens, with its name decoded", () => {
    expect(readFileAddress("file:///C:/Temp/invoice.xml", matches)).toEqual({ request: REQUEST, hash: "" });
    expect(readFileAddress("file:///C:/My%20Files/a%20b.YAML", matches)?.request.name).toBe("a b.YAML");
  });

  test("keeps the hash apart from the file's address", () => {
    expect(readFileAddress(`file:///C:/Temp/invoice.xml${STANDALONE_HASH}`, matches)).toEqual({
      request: REQUEST,
      hash: STANDALONE_HASH,
    });
  });

  test("reads only the files the content script runs on", () => {
    for (const address of [
      "file:///C:/Temp/notes.txt",
      "file:///C:/Temp/invoice.xml?x=1",
      "file:///C:/Temp/invoice.Xml",
      "file:///C:/Temp/",
      "https://example.com/invoice.xml",
    ]) {
      expect(readFileAddress(address, matches)).toBeUndefined();
    }
  });
});
