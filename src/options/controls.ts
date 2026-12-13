/**
 * The parts the settings page is built from: its header, groups of settings, rows, switches
 * and number fields.
 *
 * @packageDocumentation
 */
import { m } from "../paraglide/messages";
import type { Accent } from "../settings/settings";
import { CLASS } from "../view/classes";
import { createButton, createElement, setPressed } from "../view/dom";
import { type Action, type ChoiceRow, choiceAction } from "../view/actions";
import { createStamp, createStampValue } from "../view/components/stamp";

/** A segmented switch: its choices, what they are called, and what choosing one does. */
export interface Choices<T> {
  /** The name of the switch, for screen readers. */
  readonly label: string;
  /** The start of each button's action name, followed by the choice's key. */
  readonly action: ChoiceRow;
  /** The choices, in the order they are shown. */
  readonly choices: readonly T[];
  /** Returns a choice's key, the same in every language, such as `on`. Defaults to the choice as text. */
  readonly keyOf?: (choice: T) => string;
  /** Returns what a choice's button shows, in the language of the page. */
  readonly labelOf: (choice: T) => string;
  /** Returns what a choice's button shows before its name, such as a swatch of its colour. */
  readonly markOf?: (choice: T) => HTMLElement;
  /** The choice in use. */
  readonly current: T;
  /** Called with the choice that was clicked. */
  readonly onChoose: (choice: T) => void;
}

/** A field for a whole number on the settings page. */
export interface NumberField {
  /** The number in use. */
  readonly value: number;
  /** The smallest and the largest number allowed. Others are moved into the range. */
  readonly range: { readonly min: number; readonly max: number };
  /** How far the arrows of the field change the number. */
  readonly step: number;
  /** Names the field in its `data-action` attribute, which the tests use to find it. */
  readonly action: Action;
  /** Its name, for screen readers. */
  readonly label: string;
  /** The unit shown after it. */
  readonly unit: string;
  /** Called with a new number, already within the range. */
  readonly onChange: (value: number) => void;
}

/** The choices of a switch that turns a setting on or off. */
export const ON_OFF: Pick<Choices<boolean>, "choices" | "keyOf" | "labelOf"> = {
  choices: [true, false],
  keyOf: (on) => (on ? "on" : "off"),
  labelOf: (on) => (on ? m.on() : m.off()),
};

/**
 * Creates the header of the page, which stays at the top: the icon and the name of the
 * extension, then a stamp with its version and whether changes were saved.
 *
 * @param saveState - The value of the stamp's last cell, which says whether changes were saved.
 * @returns The header.
 */
export function createHeader(saveState: HTMLElement): HTMLElement {
  const header = createElement("header", CLASS.optionsHeader);
  const icon = createElement("img");
  icon.src = "icons/48.png";
  icon.alt = "";
  const name = createElement("div");
  name.append(
    createElement("h1", undefined, m.settingsTitle()),
    createElement("p", undefined, "Code Language Beautifier"),
  );
  const title = createElement("div", CLASS.optionsTitle);
  title.append(icon, name);
  const bar = createElement("div", CLASS.optionsBar);
  bar.append(
    title,
    createStamp([
      [m.stampVersion(), createStampValue(CLASS.optionsVersion, chrome.runtime.getManifest().version)],
      [m.stampChanges(), saveState],
    ]),
  );
  header.appendChild(bar);
  return header;
}

/**
 * Creates a group of settings: a heading over a ruled box with one row per setting.
 *
 * @param title - The heading.
 * @param rows - The rows.
 * @returns The group.
 */
export function createGroup(title: string, rows: readonly HTMLElement[]): HTMLElement {
  const group = createElement("section", CLASS.optionsGroup);
  const list = createElement("div", CLASS.optionsList);
  list.append(...rows);
  group.append(createElement("h2", CLASS.optionsGroupTitle, title), list);
  return group;
}

/**
 * Creates a row with a setting's name, what it does and its control.
 *
 * @param title - The name.
 * @param description - What it does.
 * @param control - The switch or field.
 * @returns The row.
 */
export function createRow(title: string, description: string, control: HTMLElement): HTMLElement {
  const row = createElement("section", CLASS.option);
  const text = createElement("div", CLASS.optionText);
  text.append(createElement("h2", CLASS.optionTitle, title), createElement("p", CLASS.optionDescription, description));
  const holder = createElement("div", CLASS.optionControl);
  holder.append(control);
  row.append(text, holder);
  return row;
}

/**
 * Creates a row whose control is a segmented switch named like the row.
 *
 * @typeParam T - The type of the choices.
 * @param title - The setting's name, which also names the switch.
 * @param description - What it does.
 * @param choices - The switch, without its name.
 * @returns The row.
 */
export function createChoiceRow<T>(
  title: string,
  description: string,
  choices: Omit<Choices<T>, "label">,
): HTMLElement {
  return createRow(title, description, createChoices({ ...choices, label: title }));
}

/**
 * Creates a segmented switch with one button per choice, like the Formatted / Source switch.
 *
 * @typeParam T - The type of the choices.
 * @param options - The choices, what they are called, and what choosing one does.
 * @returns The switch.
 */
function createChoices<T>(options: Choices<T>): HTMLElement {
  const { label, action, choices, keyOf = String, labelOf, markOf, current, onChoose } = options;
  const group = createElement("span", CLASS.segmented);
  group.setAttribute("role", "group");
  group.setAttribute("aria-label", label);
  group.style.setProperty("--segment-count", String(choices.length));
  const select = (index: number): void => {
    buttons.forEach((button, i) => {
      setPressed(button, i === index);
    });
    group.style.setProperty("--segment-index", String(index));
  };
  const buttons = choices.map((choice, index) => {
    const button = createButton({
      label: labelOf(choice),
      action: choiceAction(action, keyOf(choice)),
      onClick: () => {
        select(index);
        onChoose(choice);
      },
    });
    if (markOf) button.prepend(markOf(choice));
    return button;
  });
  select(Math.max(0, choices.indexOf(current)));
  group.append(...buttons);
  return group;
}

/**
 * Creates a dot in an accent colour, whatever the accent colour of the page.
 *
 * @param accent - The accent colour.
 * @returns The dot, hidden from screen readers, which read the colour's name next to it.
 */
export function createAccentSwatch(accent: Accent): HTMLElement {
  const swatch = createElement("span", CLASS.accentSwatch);
  swatch.dataset["accent"] = accent;
  swatch.setAttribute("aria-hidden", "true");
  return swatch;
}

/**
 * Creates a field for a whole number, with its unit after it.
 *
 * @param field - The number in use, its range, its step, its action name, its name for
 *   screen readers, its unit and what to do with a new number.
 * @returns The field with its unit.
 */
export function createNumberInput(field: NumberField): HTMLElement {
  const { value, range, step, action, label, unit, onChange } = field;
  const input = createElement("input", CLASS.input);
  input.type = "number";
  input.min = String(range.min);
  input.max = String(range.max);
  input.step = String(step);
  input.value = String(value);
  input.dataset["action"] = action;
  input.setAttribute("aria-label", label);
  input.addEventListener("change", () => {
    const typed = Math.round(Number(input.value));
    const number = Number.isFinite(typed) ? Math.min(range.max, Math.max(range.min, typed)) : value;
    input.value = String(number);
    onChange(number);
  });
  const holder = createElement("label");
  holder.append(input, createElement("span", undefined, unit));
  return holder;
}
