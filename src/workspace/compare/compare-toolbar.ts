/**
 * The toolbar of a comparison.
 *
 * @packageDocumentation
 */
import type { CompareLayout } from "../../diff/rows";
import { m } from "../../paraglide/messages";
import { CLASS } from "../../view/classes";
import type { Component } from "../../view/component";
import { createButton, createDivider, createElement, setPressed } from "../../view/dom";
import { createIcon } from "../../view/icons";
import type { CompareText } from "../state/workspace";
import { ACTION, type Action } from "../../view/actions";

/** What the buttons of the toolbar ask the comparison to do. */
export interface CompareToolbarActions {
  /** Goes to the next change, or with -1 the previous one. */
  readonly step: (direction: 1 | -1) => void;
  /** Shows the files side by side or in one column. */
  readonly setLayout: (layout: CompareLayout) => void;
  /** Compares the formatted text of the files or their source text. */
  readonly setText: (text: CompareText) => void;
  /** Swaps the files, so the second one is shown on the left. */
  readonly swap: () => void;
}

/**
 * The toolbar of a comparison: the names of the files, how many lines changed, the switches
 * between side by side and inline and between formatted and source text, and the buttons that
 * go from change to change.
 */
export class CompareToolbar implements Component {
  readonly element = createElement("div", CLASS.toolbar);
  readonly #counts = createElement("span", [CLASS.stats, CLASS.changeCounts]);
  readonly #position = createElement("span", CLASS.changePosition);
  readonly #previous: HTMLButtonElement;
  readonly #next: HTMLButtonElement;
  readonly #layoutButtons: ReadonlyMap<CompareLayout, HTMLButtonElement>;
  readonly #textButtons: ReadonlyMap<CompareText, HTMLButtonElement>;

  /**
   * Creates the toolbar.
   *
   * @param names - The names of both files.
   * @param actions - What its buttons do.
   */
  constructor(names: string, actions: CompareToolbarActions) {
    this.#previous = createButton({
      label: m.previousChange(),
      action: ACTION.previousChange,
      icon: "chevronUp",
      iconOnly: true,
      onClick: () => {
        actions.step(-1);
      },
    });
    this.#next = createButton({
      label: m.nextChange(),
      action: ACTION.nextChange,
      icon: "chevronDown",
      iconOnly: true,
      onClick: () => {
        actions.step(1);
      },
    });
    this.#layoutButtons = new Map([
      ["split", createChoice(m.compareSideBySide(), m.compareSideBySideTitle(), ACTION.compareSideBySide)],
      ["inline", createChoice(m.compareInline(), m.compareInlineTitle(), ACTION.compareInline)],
    ]);
    this.#textButtons = new Map([
      ["formatted", createChoice(m.viewFormatted(), m.compareFormattedTitle(), ACTION.compareFormatted)],
      ["source", createChoice(m.viewSource(), m.compareSourceTitle(), ACTION.compareSource)],
    ]);
    for (const [layout, button] of this.#layoutButtons) {
      button.addEventListener("click", () => {
        actions.setLayout(layout);
      });
    }
    for (const [text, button] of this.#textButtons) {
      button.addEventListener("click", () => {
        actions.setText(text);
      });
    }
    this.#position.setAttribute("aria-live", "polite");
    this.element.append(this.#createTitle(names), this.#createControls(actions));
  }

  /**
   * Shows the layout and the text that are compared.
   *
   * @param layout - Side by side or inline.
   * @param text - The formatted text or the source text.
   */
  showChoices(layout: CompareLayout, text: CompareText): void {
    for (const [each, button] of this.#layoutButtons) setPressed(button, each === layout);
    for (const [each, button] of this.#textButtons) setPressed(button, each === text);
  }

  /**
   * Shows how many lines were removed and added.
   *
   * @param counts - The numbers of lines.
   */
  showCounts({ removed, added }: { readonly removed: number; readonly added: number }): void {
    this.#counts.textContent = `+${String(added)} −${String(removed)}`;
    this.#counts.title = m.linesChangedTitle({ added, removed });
  }

  /**
   * Shows which change was last gone to, or how many there are.
   *
   * @param current - The change last gone to, counted from 0, or -1 for none.
   * @param count - The number of changes.
   */
  showPosition(current: number, count: number): void {
    this.#position.textContent =
      count === 0
        ? m.noChanges()
        : current < 0
          ? m.changeCount({ count })
          : m.changePosition({ current: current + 1, count });
    this.#previous.disabled = count === 0;
    this.#next.disabled = count === 0;
  }

  /**
   * Creates the names of the files, with the numbers of changed lines after them.
   *
   * @param names - The names of both files.
   * @returns The title.
   */
  #createTitle(names: string): HTMLElement {
    const title = createElement("div", CLASS.toolbarTitle);
    const name = createElement("span", CLASS.fileName, names);
    name.title = names;
    title.append(createIcon("compare"), name, this.#counts);
    return title;
  }

  /**
   * Creates the switches and the buttons.
   *
   * @param actions - What the swap button does.
   * @returns The controls.
   */
  #createControls(actions: CompareToolbarActions): HTMLElement {
    const controls = createElement("div", CLASS.toolbarControls);
    controls.append(
      createSegmented(m.compareLayoutSwitch(), [...this.#layoutButtons.values()]),
      createSegmented(m.compareTextSwitch(), [...this.#textButtons.values()]),
      createButton({
        label: m.swapSides(),
        action: ACTION.swapSides,
        icon: "swap",
        iconOnly: true,
        onClick: () => {
          actions.swap();
        },
      }),
      createDivider(),
      this.#position,
      this.#previous,
      this.#next,
    );
    return controls;
  }
}

/**
 * Creates a button of a switch.
 *
 * @param label - What it says.
 * @param title - Its tooltip.
 * @param action - What it does, for tests.
 * @returns The button.
 */
function createChoice(label: string, title: string, action: Action): HTMLButtonElement {
  return createButton({ label, title, action });
}

/**
 * Groups buttons into a segmented control.
 *
 * @param label - What the control is called, for screen readers.
 * @param buttons - The buttons.
 * @returns The control.
 */
function createSegmented(label: string, buttons: readonly HTMLButtonElement[]): HTMLElement {
  const group = createElement("span", CLASS.segmented);
  group.setAttribute("role", "group");
  group.setAttribute("aria-label", label);
  group.append(...buttons);
  return group;
}
