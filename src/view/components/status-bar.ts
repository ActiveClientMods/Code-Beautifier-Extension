import type { Formatter } from "../../formats/core/formatter"
import { m } from "../../paraglide/messages"
import { CLASS } from "../classes"
import type { Component } from "../component"
import { createElement } from "../dom"
import type { Block } from "../tree/block"
import type { TreeView } from "../tree/tree-view"
import { CopyButton } from "./copy-button"

/**
 * What the status bar needs.
 *
 * @typeParam N - The type of the nodes.
 */
export interface StatusBarOptions<N extends object> {
  /** The view whose hovered and selected entry the bar follows. Its syntax writes the paths. */
  readonly tree: TreeView<N>
  /** Formats the selected entry for Copy element. */
  readonly formatter: Formatter<N>
  /** How long the copy buttons show the outcome, in milliseconds. */
  readonly copyFeedbackMs: number
  /** The indentation per level when an entry is copied in another language. */
  readonly copyIndent: string
  /** Why the file can't be copied in another language, shown on that button, or null if it can. */
  readonly conversionOffBecause: string | null
}

/**
 * The bar at the bottom of the page.
 *
 * @remarks
 * It shows the path of the hovered entry, or of the selected one when nothing is
 * hovered, and has buttons that copy the selected entry, its text or its path. In YAML and
 * JSON a further button copies the selected entry in the other language.
 *
 * @typeParam N - The type of the nodes.
 */
export class StatusBar<N extends object> implements Component {
  readonly element = createElement("div", CLASS.statusBar)

  readonly #tree: TreeView<N>
  readonly #crumbs = createElement("nav", CLASS.crumbs)
  readonly #copyButtons: CopyButton[]
  /** Copies the value of the selected entry as plain text, in languages whose entries have one. */
  readonly #textButton: CopyButton | null

  /**
   * Creates the status bar and starts following the tree.
   *
   * @param options - The tree and how to copy.
   */
  constructor({ tree, formatter, copyFeedbackMs, copyIndent, conversionOffBecause }: StatusBarOptions<N>) {
    this.#tree = tree
    const { paths } = tree.syntax
    const kind = tree.syntax.entryKind
    this.#crumbs.setAttribute("aria-label", m.pathOfEntry({ kind }))
    const selected = (): N | null => tree.selected.value?.node ?? null
    const { syntax } = tree
    this.#textButton = syntax.textOf
      ? new CopyButton({
          label: m.copyText(),
          action: "copy-text",
          title: m.copyTextTitle({ kind }),
          feedbackMs: copyFeedbackMs,
          getText: () => {
            const node = selected()
            return node && (syntax.textOf?.(node) ?? null)
          },
        })
      : null
    this.#copyButtons = [
      new CopyButton({
        label: m.copyEntry({ kind }),
        action: "copy-element",
        title: m.copyEntryTitle({ kind }),
        feedbackMs: copyFeedbackMs,
        getText: () => {
          const node = selected()
          return node && formatter.format(node)
        },
      }),
      ...(this.#textButton ? [this.#textButton] : []),
      new CopyButton({
        label: m.copyPath({ pathKind: paths.kind }),
        action: "copy-path",
        title: m.copyPathTitle({ kind, example: paths.example }),
        feedbackMs: copyFeedbackMs,
        getText: () => {
          const node = selected()
          return node && paths.pathOf(node)
        },
      }),
    ]
    const { conversion } = syntax
    const convertButton = conversion
      ? new CopyButton({
          label: m.copyAs({ language: conversion.name }),
          action: "copy-converted",
          title: m.copyEntryAsTitle({ kind, language: conversion.name }),
          feedbackMs: copyFeedbackMs,
          getText: () => {
            const node = selected()
            return node && conversion.convert(node, copyIndent)
          },
        })
      : null
    if (convertButton) this.#copyButtons.push(convertButton)
    this.element.append(this.#crumbs, ...this.#copyButtons.map((button) => button.element))
    const titles = new Map(this.#copyButtons.map((button) => [button, button.element.title]))
    tree.hovered.subscribe(() => {
      this.#render()
    })
    tree.selected.subscribe((block) => {
      for (const [button, title] of titles) {
        button.disabled = !block
        button.title = block ? title : m.selectFirst({ title })
      }
      if (this.#textButton && block && syntax.textOf?.(block.node) === null) {
        this.#textButton.disabled = true
        this.#textButton.title = m.noOwnText({ kind })
      }
      if (convertButton && conversionOffBecause !== null) {
        convertButton.disabled = true
        convertButton.title = conversionOffBecause
      }
      this.#render()
    })
  }

  /**
   * Shows the path of the hovered or selected entry. A path too long for the bar is scrolled
   * to its end, so the entry itself stays visible.
   */
  #render(): void {
    const block = this.#tree.hovered.value ?? this.#tree.selected.value
    if (!block) {
      this.#crumbs.replaceChildren(createElement("span", CLASS.hint, m.statusHint()))
      return
    }
    this.#crumbs.replaceChildren()
    block.path.forEach((step, i) => {
      if (i > 0) this.#crumbs.appendChild(createElement("span", CLASS.crumbSeparator, "/")).ariaHidden = "true"
      this.#crumbs.appendChild(this.#createCrumb(step))
    })
    this.#crumbs.scrollLeft = this.#crumbs.scrollWidth
  }

  /**
   * Creates one step of the path. A click on it selects that entry and scrolls to it.
   *
   * @param block - The block of the step.
   * @returns The step, a button.
   */
  #createCrumb(block: Block<N>): HTMLButtonElement {
    const { text, label } = this.#tree.syntax.paths.stepOf(block.node)
    const crumb = createElement("button", CLASS.crumb, text)
    crumb.type = "button"
    crumb.title = m.selectCrumb({ kind: this.#tree.syntax.entryKind })
    if (label) crumb.appendChild(createElement("span", CLASS.crumbId, ` ${label}`))
    crumb.addEventListener("click", () => {
      this.#tree.selected.set(block)
      this.#tree.scrollToBlock(block)
    })
    return crumb
  }
}
