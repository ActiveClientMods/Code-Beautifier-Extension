import { afterEach, describe, expect, test } from "bun:test";
import { configureSync, getLogger, type LogRecord, resetSync } from "@logtape/logtape";
import { describeTarget, fieldValue, keyName, watchInteractions } from "../../../src/log/interactions.ts";

/**
 * Logs what the user does on the page into a list, at every level.
 *
 * @returns The records, which grow as events happen, and a signal that stops the logging.
 */
function watch(): { readonly records: LogRecord[]; readonly stop: () => void } {
  const records: LogRecord[] = [];
  configureSync({
    reset: true,
    sinks: {
      list: (record) => {
        records.push(record);
      },
    },
    loggers: [
      { category: ["test"], sinks: ["list"], lowestLevel: "trace" },
      { category: ["logtape", "meta"], lowestLevel: null },
    ],
  });
  const controller = new AbortController();
  watchInteractions(document, getLogger(["test"]), controller.signal);
  return {
    records,
    stop: () => {
      controller.abort();
    },
  };
}

/**
 * Presses a key on an element.
 *
 * @param target - The element.
 * @param init - The key, and the keys held with it.
 */
function press(target: Element, init: KeyboardEventInit): void {
  target.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, ...init }));
}

afterEach(() => {
  document.body.replaceChildren();
  resetSync();
});

describe("logging what the user does", () => {
  test("names a control by its action, and other elements by their tag and class", () => {
    const button = document.body.appendChild(document.createElement("button"));
    button.dataset["action"] = "copy";
    const icon = button.appendChild(document.createElement("span"));
    icon.className = "xb-icon other";
    const line = document.body.appendChild(document.createElement("span"));
    line.className = "xb-tag";
    line.textContent = "<secret>";
    expect(describeTarget(icon)).toEqual({ action: "copy", element: "span.xb-icon" });
    expect(describeTarget(line)).toEqual({ element: "span.xb-tag" });
    expect(describeTarget(null)).toEqual({ element: "document" });
  });

  test("names keys and shortcuts but never typed characters", () => {
    const key = (init: KeyboardEventInit): string | undefined => keyName(new KeyboardEvent("keydown", init));
    expect(key({ key: "a" })).toBeUndefined();
    expect(key({ key: "A", shiftKey: true })).toBeUndefined();
    expect(key({ key: "Shift", shiftKey: true })).toBeUndefined();
    expect(key({ key: "Enter" })).toBe("Enter");
    expect(key({ key: "f", ctrlKey: true, shiftKey: true })).toBe("Ctrl+Shift+F");
    expect(key({ key: " ", altKey: true })).toBe("Alt+Space");
    expect(key({ key: "ArrowDown", metaKey: true })).toBe("Meta+ArrowDown");
  });

  test("tells the value of a choice, but only the length of typed text", () => {
    const text = document.createElement("input");
    text.value = "IBAN DE00";
    expect(fieldValue(text)).toEqual({ length: 9 });
    const number = document.createElement("input");
    number.type = "number";
    number.value = "2000";
    expect(fieldValue(number)).toEqual({ value: "2000" });
    const box = document.createElement("input");
    box.type = "checkbox";
    box.checked = true;
    expect(fieldValue(box)).toEqual({ checked: true });
    expect(fieldValue(document.body)).toEqual({});
  });

  test("logs clicks on controls at debug, and other clicks at trace", () => {
    const { records, stop } = watch();
    const button = document.body.appendChild(document.createElement("button"));
    button.dataset["action"] = "expand-all";
    button.click();
    document.body.click();
    stop();
    button.click();
    expect(records.map(({ level, message }) => [level, message.join("")])).toEqual([
      ["debug", "Clicked expand-all"],
      ["trace", "Clicked body"],
    ]);
  });

  test("logs changed fields, shortcuts and named keys", () => {
    const { records, stop } = watch();
    const field = document.body.appendChild(document.createElement("input"));
    field.dataset["action"] = "search";
    field.value = "secret";
    field.dispatchEvent(new Event("change", { bubbles: true }));
    press(field, { key: "s" });
    press(field, { key: "Enter" });
    press(field, { key: "f", ctrlKey: true });
    stop();
    expect(records.map(({ level, message }) => [level, message.join("")])).toEqual([
      ["debug", "Changed search"],
      ["trace", "Pressed Enter"],
      ["debug", "Pressed Ctrl+F"],
    ]);
    expect(records[0]?.properties).toEqual({ action: "search", element: "input", length: 6 });
    expect(JSON.stringify(records.map(({ properties }) => properties))).not.toContain("secret");
  });
});
