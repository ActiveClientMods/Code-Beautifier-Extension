import { afterEach, describe, expect, spyOn, test } from "bun:test";
import type { Attachment } from "../../../../src/formats/core/syntax.ts";
import { AttachmentUrls } from "../../../../src/view/tree/attachment.ts";

/** An attachment with the text "hello". */
const hello: Attachment = { fileName: "hello.txt", mimeType: "text/plain", base64: "aGVs\nbG8=" };

afterEach(() => {
  spyOn(URL, "createObjectURL").mockRestore();
  spyOn(URL, "revokeObjectURL").mockRestore();
});

describe("attachment URLs", () => {
  test("give an attachment the same URL each time it is asked for as the same type", async () => {
    const create = spyOn(URL, "createObjectURL");
    const urls = new AttachmentUrls();
    const url = urls.get(hello, "text/plain");
    expect(url).not.toBeNull();
    expect(urls.get(hello, "text/plain")).toBe(url);
    expect(urls.get(hello, "application/octet-stream")).not.toBe(url);
    expect(create).toHaveBeenCalledTimes(2);
    const [blob] = create.mock.calls[0] ?? [];
    expect(blob instanceof Blob ? await blob.text() : "").toBe("hello");
  });

  test("give no URL for text that is not base64", () => {
    expect(new AttachmentUrls().get({ ...hello, base64: "not base64!" }, "text/plain")).toBeNull();
  });

  test("release every URL when the view goes away", () => {
    const revoke = spyOn(URL, "revokeObjectURL");
    const view = new AbortController();
    const urls = new AttachmentUrls(view.signal);
    const made = [urls.get(hello, "text/plain"), urls.get(hello, "application/octet-stream")];
    expect(revoke).not.toHaveBeenCalled();
    view.abort();
    expect(revoke.mock.calls.map(([url]): string | null => url)).toEqual(made);
  });
});
