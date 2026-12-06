import { CLASS } from "../classes"
import type { Component } from "../component"
import { appendSpan, createButton, createElement } from "../dom"
import { pluralize } from "../plural"

/**
 * A note under the search box when a search with `*` finds nothing. It offers the same search
 * with `*` read as any text, as in file names.
 *
 * @remarks
 * In a plain search `*` finds a star, and in a regular expression it repeats what comes
 * before it. Both are easy to mix up with the `*` of file names.
 */
export class SearchHint implements Component {
  readonly element = createElement("div", CLASS.searchHint)

  readonly #onUse: (pattern: string) => void

  /**
   * Creates the note. It is hidden until {@link SearchHint.show} is called.
   *
   * @param onUse - Called with the suggested regular expression when it is clicked.
   */
  constructor(onUse: (pattern: string) => void) {
    this.#onUse = onUse
    this.element.hidden = true
    this.element.setAttribute("role", "status")
    // Clicks leave the focus in the search box
    this.element.addEventListener("mousedown", (event) => {
      event.preventDefault()
    })
  }

  /**
   * Shows the note.
   *
   * @param pattern - The suggested regular expression.
   * @param wasRegex - Whether the search was already a regular expression.
   * @param count - How many lines the suggestion finds.
   */
  show(pattern: string, wasRegex: boolean, count: number): void {
    const button = createButton({
      label: pattern,
      action: "use-wildcard",
      title: `Search for ${pattern} as a regular expression`,
      onClick: () => {
        this.hide()
        this.#onUse(pattern)
      },
    })
    const reason = wasRegex ? " repeats the character before it." : " only finds a star."
    this.element.replaceChildren()
    const text = appendSpan(this.element, "")
    text.append(createElement("code", undefined, "*"), `${reason} For any text, try`)
    this.element.appendChild(button)
    appendSpan(this.element, pluralize(count, "match", "matches"), CLASS.searchHintCount)
    this.element.hidden = false
  }

  /** Hides the note. */
  hide(): void {
    this.element.hidden = true
  }
}
