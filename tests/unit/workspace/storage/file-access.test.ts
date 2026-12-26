import { describe, expect, test } from "bun:test";
import {
  droppedFiles,
  type FileHandle,
  openableExtensions,
  readBlob,
  readHandle,
  type ReadResult,
  readUrl,
  tabLanguageOf,
} from "../../../../src/workspace/storage/file-access.ts";
import { pdfWith } from "../../../support/pdf.ts";

/**
 * Makes a `fetch` that answers every request with one response, or fails.
 *
 * @param answer - The response, or an error to throw.
 * @returns The fetch, and the addresses it was asked for.
 */
function fakeFetch(answer: Response | Error): { fetch: typeof fetch; asked: string[] } {
  const asked: string[] = [];
  const fetchFile = (input: string): Promise<Response> => {
    asked.push(input);
    return answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer);
  };
  return { fetch: fetchFile as typeof fetch, asked };
}

/**
 * Makes a file handle that answers permission questions as given.
 *
 * @param permission - What `queryPermission` answers, or undefined for a handle without it.
 * @param afterAsking - What `requestPermission` answers.
 * @param content - The content of the file, or an error that reading it throws.
 * @returns The handle, and how often it asked for permission.
 */
function fakeHandle(
  permission: PermissionState | undefined,
  afterAsking: PermissionState = "granted",
  content: string | Error = "<a/>",
): { handle: FileHandle; requests: () => number } {
  let requests = 0;
  const handle = {
    kind: "file",
    name: "a.xml",
    getFile: () => (content instanceof Error ? Promise.reject(content) : Promise.resolve(new File([content], "a.xml"))),
    ...(permission === undefined
      ? {}
      : {
          queryPermission: () => Promise.resolve(permission),
          requestPermission: () => {
            requests++;
            return Promise.resolve(afterAsking);
          },
        }),
  };
  return { handle: handle as unknown as FileHandle, requests: () => requests };
}

describe("readUrl", () => {
  test("reads and decodes a file by its address", async () => {
    const bytes = Uint8Array.from([0xef, 0xbb, 0xbf, ...new TextEncoder().encode("<a>ä</a>")]);
    const { fetch, asked } = fakeFetch(new Response(bytes));
    expect(await readUrl("file:///C:/a.xml", fetch)).toEqual({ ok: true, text: "<a>ä</a>" });
    expect(asked).toEqual(["file:///C:/a.xml"]);
  });

  test("says the file can't be read when the request fails or is refused", async () => {
    for (const answer of [new TypeError("Failed to fetch"), new Response("gone", { status: 404 })]) {
      expect(await readUrl("file:///C:/gone.xml", fakeFetch(answer).fetch)).toEqual({
        ok: false,
        reason: "unreadable",
      });
    }
  });
});

describe("readHandle", () => {
  test("reads a file the browser lets the extension read", async () => {
    for (const permission of ["granted", undefined] as const) {
      expect(await readHandle(fakeHandle(permission).handle, false)).toEqual({ ok: true, text: "<a/>" });
    }
  });

  test("asks for permission only when it may, right after a click", async () => {
    const quiet = fakeHandle("prompt");
    expect(await readHandle(quiet.handle, false)).toEqual({ ok: false, reason: "needs-permission" });
    expect(quiet.requests()).toBe(0);
    const asked = fakeHandle("prompt");
    expect(await readHandle(asked.handle, true)).toEqual({ ok: true, text: "<a/>" });
    expect(asked.requests()).toBe(1);
  });

  test("needs permission when the user says no, or the browser refused before", async () => {
    expect(await readHandle(fakeHandle("prompt", "denied").handle, true)).toEqual({
      ok: false,
      reason: "needs-permission",
    });
    const denied = fakeHandle("denied");
    expect(await readHandle(denied.handle, true)).toEqual({ ok: false, reason: "needs-permission" });
    expect(denied.requests()).toBe(0);
  });

  test("says the file can't be read when it is gone", async () => {
    const { handle } = fakeHandle("granted", "granted", new DOMException("gone", "NotFoundError"));
    expect(await readHandle(handle, true)).toEqual({ ok: false, reason: "unreadable" });
  });
});

describe("readBlob", () => {
  test("reads and decodes a picked file", async () => {
    const bytes = Uint8Array.from([0xff, 0xfe, 0x7b, 0x00, 0x7d, 0x00]);
    expect(await readBlob(new Blob([bytes]))).toEqual({ ok: true, text: "{}" });
  });

  test("says the file can't be read when reading fails", async () => {
    const broken = { arrayBuffer: () => Promise.reject(new DOMException("changed", "NotReadableError")) };
    expect(await readBlob(broken as unknown as Blob)).toEqual({ ok: false, reason: "unreadable" });
  });
});

describe("PDFs", () => {
  test("give the invoice embedded in them, from an address, a handle or a picked file", async () => {
    const pdf = pdfWith({ "factur-x.xml": '<?xml version="1.0" encoding="UTF-8"?><a>ä</a>' });
    const expected: ReadResult = { ok: true, text: '<?xml version="1.0" encoding="UTF-8"?><a>ä</a>' };
    expect(await readBlob(new Blob([pdf]))).toEqual(expected);
    expect(await readUrl("file:///C:/a.pdf", fakeFetch(new Response(pdf)).fetch)).toEqual(expected);
  });

  test("say why they give none", async () => {
    expect(await readBlob(new Blob([pdfWith({})]))).toEqual({ ok: false, reason: "pdf-without-invoice" });
    expect(await readBlob(new Blob([pdfWith({}, { isEncrypted: true })]))).toEqual({
      ok: false,
      reason: "pdf-encrypted",
    });
  });

  test("open in tabs as XML, like the other files in their own language", () => {
    expect(["a.pdf", "A.PDF", "a.xml", "a.yml"].map((name) => tabLanguageOf(name)?.name)).toEqual([
      "XML",
      "XML",
      "XML",
      "YAML",
    ]);
    expect(tabLanguageOf("a.pdf.txt")).toBeUndefined();
  });
});

describe("droppedFiles", () => {
  /**
   * Makes the data of a drop with some items.
   *
   * @param items - The items.
   * @returns The data, as far as `droppedFiles` reads it.
   */
  const dropOf = (items: readonly object[]): DataTransfer => ({ items }) as unknown as DataTransfer;

  test("takes the handles of dropped files where the browser gives them, and the files elsewhere", async () => {
    const { handle } = fakeHandle("granted");
    const file = new File(["{}"], "b.json");
    const files = await droppedFiles(
      dropOf([
        {
          kind: "file",
          getAsFile: () => new File([""], "a.xml"),
          getAsFileSystemHandle: () => Promise.resolve(handle),
        },
        { kind: "file", getAsFile: () => file },
        { kind: "string", getAsFile: () => null },
      ]),
    );
    expect(files).toEqual([
      { name: "a.xml", handle },
      { name: "b.json", file },
    ]);
  });

  test("falls back to the file when there is no handle, or a folder was dropped", async () => {
    const file = new File(["a: 1"], "c.yaml");
    const folder = { kind: "directory", name: "c.yaml" };
    const files = await droppedFiles(
      dropOf([
        { kind: "file", getAsFile: () => file, getAsFileSystemHandle: () => Promise.resolve(null) },
        { kind: "file", getAsFile: () => file, getAsFileSystemHandle: () => Promise.resolve(folder) },
        { kind: "file", getAsFile: () => file, getAsFileSystemHandle: () => Promise.reject(new Error("no")) },
      ]),
    );
    expect(files).toEqual([
      { name: "c.yaml", file },
      { name: "c.yaml", file },
      { name: "c.yaml", file },
    ]);
  });

  test("leaves out items without a file", async () => {
    expect(await droppedFiles(dropOf([{ kind: "file", getAsFile: () => null }]))).toEqual([]);
  });
});

describe("openableExtensions", () => {
  test("lists the extensions of every language with their dots", () => {
    expect(openableExtensions()).toEqual([".xml", ".yaml", ".yml", ".json"]);
  });
});
