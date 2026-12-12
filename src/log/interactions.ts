/**
 * Logs what the user does on a page: clicks, changed fields, keys and dropped files.
 *
 * @remarks
 * One listener for each kind of event on the whole document sees every control, also those
 * added later, so a new button is logged without a line of its own. Controls are named by their
 * `data-action` attribute (see `view/actions.ts`), the same in every language. What the user
 * types is never logged: of a text field only the length of its text, and of a key only named
 * keys, such as Enter, and shortcuts, such as Ctrl+F.
 *
 * @packageDocumentation
 */
import type { Logger } from "@logtape/logtape";

/** The controls the log names: buttons, menu commands and fields. */
const ACTION_SELECTOR = "[data-action]";

/** The keys that change a shortcut, in the order a shortcut names them. */
const MODIFIERS = [
  ["ctrlKey", "Ctrl"],
  ["metaKey", "Meta"],
  ["altKey", "Alt"],
  ["shiftKey", "Shift"],
] as const;

/** The fields whose value is logged as it is. Others, which hold typed text, only by its length. */
const PLAIN_VALUE_TYPES = new Set(["checkbox", "radio", "number", "range", "color", "select-one"]);

/** What an event happened on: the control's action name, and the element. */
export interface Target {
  /** The `data-action` of the control, or of the closest one around the element, if there is one. */
  readonly action?: string;
  /** The element, as its tag name and first class, such as `span.xb-tag`. Never its text. */
  readonly element: string;
}

/**
 * Describes the element an event happened on.
 *
 * @param target - The target of the event.
 * @returns The action name and the element.
 */
export function describeTarget(target: EventTarget | null): Target {
  if (!(target instanceof Element)) return { element: "document" };
  const firstClass = target.classList[0];
  const element = firstClass === undefined ? target.localName : `${target.localName}.${firstClass}`;
  const action = target.closest<HTMLElement>(ACTION_SELECTOR)?.dataset["action"];
  return action === undefined ? { element } : { action, element };
}

/**
 * Names the key of a key press, for the log.
 *
 * @param event - The key press.
 * @returns For example `Ctrl+Shift+F` or `Escape`, or undefined for a character typed without
 *   Ctrl, Meta or Alt, which may be part of private text.
 */
export function keyName(event: KeyboardEvent): string | undefined {
  const isCharacter = /^.$/u.test(event.key);
  const isShortcut = event.ctrlKey || event.metaKey || event.altKey;
  if (isCharacter && !isShortcut) return undefined;
  if (["Control", "Meta", "Alt", "Shift"].includes(event.key)) return undefined;
  const key = isCharacter ? event.key.toUpperCase() : event.key;
  const held = MODIFIERS.filter(([property]) => event[property]).map(([, name]) => name);
  return [...held, key === " " ? "Space" : key].join("+");
}

/**
 * Tells what a changed field now holds, without what the user typed.
 *
 * @param target - The field.
 * @returns Its value or whether it is checked, or for text the number of characters.
 */
export function fieldValue(target: EventTarget | null): Readonly<Record<string, unknown>> {
  if (target instanceof HTMLInputElement && (target.type === "checkbox" || target.type === "radio")) {
    return { checked: target.checked };
  }
  if (
    target instanceof HTMLInputElement ||
    target instanceof HTMLSelectElement ||
    target instanceof HTMLTextAreaElement
  ) {
    return PLAIN_VALUE_TYPES.has(target.type) ? { value: target.value } : { length: target.value.length };
  }
  return {};
}

/**
 * Logs clicks, changed fields, key presses and dropped files on a page, until the signal aborts.
 *
 * @remarks
 * A click on a named control and a changed field are logged at `debug`, and so are shortcuts.
 * Clicks elsewhere, such as on a line of a file, and named keys without Ctrl, Meta or Alt are
 * logged at `trace`, as there are many of them.
 *
 * @param root - The page.
 * @param log - The logger to log with.
 * @param signal - Stops the logging when it aborts.
 */
export function watchInteractions(root: Document, log: Logger, signal?: AbortSignal): void {
  const options = { capture: true, passive: true, signal };
  root.addEventListener(
    "click",
    (event) => {
      const target = describeTarget(event.target);
      if (target.action === undefined) log.trace("Clicked {element}", { ...target });
      else log.debug("Clicked {action}", { ...target });
    },
    options,
  );
  root.addEventListener(
    "change",
    (event) => {
      const target = describeTarget(event.target);
      const properties = { ...target, ...fieldValue(event.target) };
      if (target.action === undefined) log.debug("Changed {element}", properties);
      else log.debug("Changed {action}", properties);
    },
    options,
  );
  root.addEventListener(
    "keydown",
    (event) => {
      const key = keyName(event);
      if (key === undefined) return;
      const properties = { key, ...describeTarget(event.target) };
      if (event.ctrlKey || event.metaKey || event.altKey) log.debug("Pressed {key}", properties);
      else log.trace("Pressed {key}", properties);
    },
    options,
  );
  root.addEventListener(
    "drop",
    (event) => {
      log.debug("Dropped {count} items", {
        count: event.dataTransfer?.items.length ?? 0,
        ...describeTarget(event.target),
      });
    },
    options,
  );
}
