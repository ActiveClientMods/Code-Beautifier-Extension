import type { Formatter } from "../../formats/core/formatter";
import { m } from "../../paraglide/messages";
import { CLASS } from "../classes";
import type { Component } from "../component";
import { createElement } from "../dom";
import type { Block } from "../tree/block";
import type { TreeView } from "../tree/tree-view";
import { CopyButton, type CopyButtonOptions } from "./copy-button";
import { ACTION } from "../actions";

/**
 * What the status bar needs.
 *
 * @typeParam N - The type of the nodes.
 */
export interface StatusBarOptions<N extends object> {
  /** The view whose hovered and selected entry the bar follows. Its syntax writes the paths. */
  readonly tree: TreeView<N>;
  /** Formats the selected entry for Copy element. */
  readonly formatter: Formatter<N>;
  /** How long the copy buttons show the outcome, in milliseconds. */
  readonly copyFeedbackMs: number;
  /** The indentation per level when an entry is copied in another language. */
  readonly copyIndent: string;
  /** Why the file can't be copied in another language, shown on that button, or null if it can. */
  readonly conversionOffBecause: string | null;
}

/**
 * The bar at the bottom of the page.
 *
 * @remarks
 * It shows the path of the hovered entry, or of the selected one when nothing is
 * hovered, with what the entry means in an e-invoice, and has buttons that copy the selected entry, its text or its path. In YAML and
 * JSON a further button copies the selected entry in the other language.
 *
 * @typeParam N - The type of the nodes.
 */
export class StatusBar<N extends object> implements Component {
  readonly element = createElement("div", CLASS.statusBar);

  readonly #tree: TreeView<N>;
  readonly #crumbs = createElement("nav", CLASS.crumbs);
  readonly #feedbackMs: number;
  readonly #copyButtons: CopyButton[];
  /** The titles of the copy buttons, which say what they copy while an entry is selected. */
  readonly #titles: ReadonlyMap<CopyButton, string>;
  /** Copies the value of the selected entry as plain text, in languages whose entries have one. */
  readonly #textButton: CopyButton | null;
  /** Copies the selected entry in another language, in languages that convert to one. */
  readonly #convertButton: CopyButton | null;
  readonly #conversionOffBecause: string | null;

  /**
   * Creates the status bar and starts following the tree.
   *
   * @param options - The tree and how to copy.
   */
  constructor({ tree, formatter, copyFeedbackMs, copyIndent, conversionOffBecause }: StatusBarOptions<N>) {
    this.#tree = tree;
    this.#feedbackMs = copyFeedbackMs;
    this.#conversionOffBecause = conversionOffBecause;
    const { syntax } = tree;
    const { paths, conversion, entryKind: kind } = syntax;
    this.#crumbs.setAttribute("aria-label", m.pathOfEntry({ kind }));
    this.#textButton = syntax.textOf
      ? this.#createCopyButton(
          { label: m.copyText(), action: ACTION.copyText, title: m.copyTextTitle({ kind }) },
          (node) => syntax.textOf?.(node) ?? null,
        )
      : null;
    this.#convertButton = conversion
      ? this.#createCopyButton(
          {
            label: m.copyAs({ language: conversion.name }),
            action: ACTION.copyConverted,
            title: m.copyEntryAsTitle({ kind, language: conversion.name }),
          },
          (node) => conversion.convert(node, copyIndent),
        )
      : null;
    this.#copyButtons = [
      this.#createCopyButton(
        { label: m.copyEntry({ kind }), action: ACTION.copyElement, title: m.copyEntryTitle({ kind }) },
        (node) => formatter.format(node),
      ),
      ...(this.#textButton ? [this.#textButton] : []),
      this.#createCopyButton(
        {
          label: m.copyPath({ pathKind: paths.kind }),
          action: ACTION.copyPath,
          title: m.copyPathTitle({ kind, example: paths.example }),
        },
        (node) => paths.pathOf(node),
      ),
      ...(this.#convertButton ? [this.#convertButton] : []),
    ];
    this.#titles = new Map(this.#copyButtons.map((button) => [button, button.element.title]));
    this.element.append(this.#crumbs, ...this.#copyButtons.map((button) => button.element));
    tree.hovered.subscribe(() => {
      this.#render();
    });
    tree.selected.subscribe((block) => {
      this.#enableCopying(block);
      this.#render();
    });
  }

  /**
   * Creates a button that copies something of the selected entry.
   *
   * @param button - Its label, action name and title.
   * @param textOf - Returns what it copies of an entry, or null if there is nothing to copy.
   * @returns The button.
   */
  #createCopyButton(
    button: Pick<CopyButtonOptions, "label" | "action" | "title">,
    textOf: (node: N) => string | null,
  ): CopyButton {
    return new CopyButton({
      ...button,
      feedbackMs: this.#feedbackMs,
      getText: () => {
        const node = this.#tree.selected.value?.node;
        return node ? textOf(node) : null;
      },
    });
  }

  /**
   * Lets the copy buttons copy the selected entry, and says why one can't, such as when
   * nothing is selected or the entry has no text of its own.
   *
   * @param block - The selected entry, or null.
   */
  #enableCopying(block: Block<N> | null): void {
    for (const [button, title] of this.#titles) {
      button.disabled = !block;
      button.title = block ? title : m.selectFirst({ title });
    }
    if (this.#textButton && block && this.#tree.syntax.textOf?.(block.node) === null) {
      this.#textButton.disabled = true;
      this.#textButton.title = m.noOwnText({ kind: this.#tree.syntax.entryKind });
    }
    if (this.#convertButton && this.#conversionOffBecause !== null) {
      this.#convertButton.disabled = true;
      this.#convertButton.title = this.#conversionOffBecause;
    }
  }

  /**
   * Shows the path of the hovered or selected entry, and what the entry means in the format of
   * the file, if it says. A path too long for the bar is scrolled
   * to its end, so the entry itself stays visible.
   */
  #render(): void {
    const block = this.#tree.hovered.value ?? this.#tree.selected.value;
    if (!block) {
      this.#crumbs.replaceChildren(createElement("span", CLASS.hint, m.statusHint()));
      return;
    }
    this.#crumbs.replaceChildren();
    block.path.forEach((step, i) => {
      if (i > 0) this.#crumbs.appendChild(createElement("span", CLASS.crumbSeparator, "/")).ariaHidden = "true";
      this.#crumbs.appendChild(this.#createCrumb(step));
    });
    const meaning = this.#tree.syntax.describe?.(block.node);
    if (meaning) this.#crumbs.appendChild(createElement("span", CLASS.crumbMeaning, meaning));
    this.#crumbs.scrollLeft = this.#crumbs.scrollWidth;
  }

  /**
   * Creates one step of the path. A click on it selects that entry and scrolls to it.
   *
   * @param block - The block of the step.
   * @returns The step, a button.
   */
  #createCrumb(block: Block<N>): HTMLButtonElement {
    const { text, label } = this.#tree.syntax.paths.stepOf(block.node);
    const crumb = createElement("button", CLASS.crumb, text);
    crumb.type = "button";
    crumb.title = m.selectCrumb({ kind: this.#tree.syntax.entryKind });
    if (label) crumb.appendChild(createElement("span", CLASS.crumbId, ` ${label}`));
    crumb.addEventListener("click", () => {
      this.#tree.selected.set(block);
      this.#tree.scrollToBlock(block);
    });
    return crumb;
  }
}
