import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { followAllowedSites } from "../../../src/background/sites.ts";

/** Something the browser tells about, such as a permission that was added. */
class FakeEvent {
  readonly #listeners: (() => void)[] = [];

  /**
   * Adds a listener.
   *
   * @param listener - The listener.
   */
  addListener(listener: () => void): void {
    this.#listeners.push(listener);
  }

  /** Tells every listener. */
  fire(): void {
    for (const listener of this.#listeners) listener();
  }
}

const realChrome = (globalThis as { chrome?: unknown }).chrome;
let origins: string[];
let registered: { id: string; matches: string[]; js: string[] }[];
let events: Record<"onInstalled" | "onStartup" | "onAdded" | "onRemoved", FakeEvent>;

/** Waits until what was started has run. */
async function settled(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 5));
}

beforeEach(() => {
  origins = ["file:///*"];
  registered = [];
  events = {
    onInstalled: new FakeEvent(),
    onStartup: new FakeEvent(),
    onAdded: new FakeEvent(),
    onRemoved: new FakeEvent(),
  };
  // As in the browser, an id can be registered only once, and only a registered one can be removed
  const scripting = {
    getRegisteredContentScripts: () => Promise.resolve([...registered]),
    registerContentScripts: (scripts: typeof registered) => {
      if (registered.length > 0) return Promise.reject(new Error("Duplicate script ID"));
      registered = [...scripts];
      return Promise.resolve();
    },
    unregisterContentScripts: () => {
      if (registered.length === 0) return Promise.reject(new Error("Nonexistent script ID"));
      registered = [];
      return Promise.resolve();
    },
  };
  Object.assign(globalThis, {
    chrome: {
      scripting,
      runtime: { onInstalled: events.onInstalled, onStartup: events.onStartup },
      permissions: {
        getAll: () => Promise.resolve({ origins: [...origins] }),
        onAdded: events.onAdded,
        onRemoved: events.onRemoved,
      },
    },
  });
  followAllowedSites();
});

afterEach(() => {
  Object.assign(globalThis, { chrome: realChrome });
});

describe("followAllowedSites", () => {
  test("runs nowhere while no website is allowed", async () => {
    events.onInstalled.fire();
    await settled();
    expect(registered).toEqual([]);
  });

  test("runs on the websites allowed at the start, and never on local files", async () => {
    origins.push("*://api.example.com/*");
    events.onStartup.fire();
    await settled();
    expect(registered).toMatchObject([{ js: ["detect.js"], matches: ["*://api.example.com/*"] }]);
  });

  test("follows every change of the permissions, also several at once", async () => {
    origins.push("*://localhost/*");
    events.onAdded.fire();
    origins.push("*://*/*");
    events.onAdded.fire();
    await settled();
    expect(registered).toMatchObject([{ matches: ["*://*/*", "*://localhost/*"] }]);
    origins = ["file:///*"];
    events.onRemoved.fire();
    await settled();
    expect(registered).toEqual([]);
  });
});
