import { afterAll, describe, expect, spyOn, test } from "bun:test";
import { SCRIPT } from "../../../src/log/entry.ts";
import {
  applyLogSettings,
  flushLog,
  getLog,
  keepEntries,
  type LogSettings,
  startLogging,
} from "../../../src/log/logging.ts";
import { timed } from "../../../src/log/timing.ts";
import { readLogEntries } from "../../../src/shared/messages.ts";

/**
 * Changes the settings of the log as the settings page would, with full addresses off.
 *
 * @param logLevel - The level.
 * @param logFullAddresses - Whether whole addresses are written.
 */
function setLog(logLevel: LogSettings["logLevel"], logFullAddresses = false): void {
  applyLogSettings({ logLevel, logFullAddresses });
}

/** The messages the content script sent to the background script. */
const sent: unknown[] = [];

/** Called when the settings page changes the settings. */
let onSettingsChange: ((changes: Record<string, { newValue?: unknown }>, areaName: string) => void) | undefined;

Object.assign(globalThis, {
  chrome: {
    runtime: {
      getManifest: () => ({ version: "9.9.9" }),
      getURL: (path: string) => `chrome-extension://abc/${path}`,
      sendMessage: (message: unknown) => {
        sent.push(message);
        return Promise.resolve(true);
      },
    },
    storage: {
      onChanged: {
        addListener: (listener: typeof onSettingsChange) => {
          onSettingsChange = listener;
        },
      },
    },
  },
});

// The log also writes each entry to the console, which the test keeps quiet
const quiet = (["debug", "info", "warn", "error"] as const).map((method) =>
  spyOn(console, method).mockImplementation(() => undefined),
);

afterAll(() => {
  // The log stays configured for the other tests, but logs nothing
  setLog("off");
  for (const spy of quiet) spy.mockRestore();
  Reflect.deleteProperty(globalThis, "chrome");
});

/**
 * Sends what waits, and returns the messages of the entries sent since the last call.
 *
 * @returns The messages, as `level message`.
 */
async function takeSent(): Promise<string[]> {
  await flushLog();
  const messages = sent
    .flatMap((message) => readLogEntries(message) ?? [])
    .map((entry) => `${entry.level} ${entry.message}`);
  sent.length = 0;
  return messages;
}

describe("the log of a script", () => {
  test("starts at the level of the settings, and sends what it keeps", async () => {
    startLogging({ script: SCRIPT.content, settings: { logLevel: "info", logFullAddresses: false }, keeping: "send" });
    const log = getLog("content");
    log.debug("Not kept");
    log.info("Opened {name}", { name: "a.xml" });
    log.error("Failed");
    expect(await takeSent()).toEqual([
      "info Started content 9.9.9 with level info",
      "info Opened a.xml",
      "error Failed",
    ]);
  });

  test("names the script and page load in each entry", async () => {
    getLog("content").warning("Slow");
    await flushLog();
    const [entry] = sent.flatMap((message) => readLogEntries(message) ?? []);
    sent.length = 0;
    expect(entry).toMatchObject({ script: "content", category: "content", level: "warning", message: "Slow" });
    expect(entry?.session).toMatch(/^[0-9a-f]{8}$/);
  });

  test("follows the level the settings page chooses", async () => {
    onSettingsChange?.({ settings: { newValue: { logLevel: "debug" } } }, "local");
    getLog("content").debug("Now kept");
    expect(await takeSent()).toEqual(["info Log level changed from info to debug", "debug Now kept"]);
    setLog("off");
    getLog("content").fatal("Nothing");
    expect(await takeSent()).toEqual([]);
    setLog("trace");
    getLog("content").trace("Every step");
    expect(await takeSent()).toEqual(["info Log level changed from off to trace", "trace Every step"]);
  });

  test("shortens the addresses of files unless full addresses are on", async () => {
    const url = "file:///C:/Users/anna/Invoices/RE-1.xml";
    getLog("content").info("Read {url}", { url, path: "C:\\Users\\anna\\RE-1.xml" });
    await flushLog();
    const [short] = sent.flatMap((message) => readLogEntries(message) ?? []);
    sent.length = 0;
    expect(short?.message).toBe("Read file:///…/RE-1.xml");
    expect(short?.properties).toEqual({ url: "file:///…/RE-1.xml", path: "…\\RE-1.xml" });
    setLog("trace", true);
    getLog("content").info("Read {url}", { url });
    expect(await takeSent()).toEqual(["info Full addresses of files in the log: true", `info Read ${url}`]);
    setLog("trace");
    expect(await takeSent()).toEqual(["info Full addresses of files in the log: false"]);
  });

  test("times steps at trace, and only runs them below it", async () => {
    const log = getLog("view");
    expect(timed(log, "Drew the tree", () => 42, { lines: 3 })).toBe(42);
    await flushLog();
    const [entry] = sent.flatMap((message) => readLogEntries(message) ?? []);
    sent.length = 0;
    expect(entry?.message).toMatch(/^Drew the tree in [\d.]+ ms$/);
    expect(entry?.properties).toMatchObject({ step: "Drew the tree", lines: 3 });
    setLog("debug");
    await takeSent();
    expect(timed(log, "Drew the tree", () => "done")).toBe("done");
    expect(await takeSent()).toEqual([]);
    setLog("trace");
    await takeSent();
  });

  test("logs errors nothing else caught", async () => {
    globalThis.dispatchEvent(new ErrorEvent("error", { error: new Error("boom"), message: "boom" }));
    globalThis.dispatchEvent(
      new ErrorEvent("error", { error: new Error("ours"), filename: "chrome-extension://abc/content.js" }),
    );
    // The own script of a local XHTML file
    globalThis.dispatchEvent(new ErrorEvent("error", { error: new Error("theirs"), filename: "file:///C:/a.xml" }));
    expect(await takeSent()).toEqual(["error Uncaught Error: boom", "error Uncaught Error: ours"]);
  });

  test("writes each entry to the console in the fixed format", async () => {
    const info = quiet[1];
    info?.mockClear();
    getLog("content").info("Shown");
    expect(await takeSent()).toEqual(["info Shown"]);
    expect(info?.mock.calls[0]?.[0]).toMatch(/^\d{4}-\d\d-\d\dT[\d:.]+Z INFO {2}content {4}[0-9a-f]{8} content Shown$/);
  });

  test("logs clicks on the page", async () => {
    const button = document.body.appendChild(document.createElement("button"));
    button.dataset["action"] = "copy";
    button.click();
    button.remove();
    expect(await takeSent()).toEqual(["debug Clicked copy"]);
  });

  test("ignores entries that are not well-formed", () => {
    expect(readLogEntries({ type: "log-entries", entries: [{ level: "info" }] })).toEqual([]);
    expect(readLogEntries({ type: "open-in-workspace", entries: [] })).toBeUndefined();
    expect(() => {
      keepEntries([]);
    }).not.toThrow();
  });
});
