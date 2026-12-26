import type { TokenKind } from "../../formats/core/token-sink";
import { CLASS } from "../classes";
import type { Component } from "../component";
import { createElement } from "../dom";
import type { TreeView } from "./tree-view";

/** The classes of tokens that can have a hint, with the kind of token each one is. */
const HINTED: readonly (readonly [className: string, kind: TokenKind])[] = [
  [CLASS.prefix, "prefix"],
  [CLASS.tagName, "tagName"],
];
/** The gap between a token and its hint, and between the hint and the edges of the window. */
const GAP = 6;

/**
 * A small box that tells more about the token under the pointer, such as the namespace a
 * prefix like `cbc:` stands for, or what a tag means in an e-invoice.
 *
 * @remarks
 * The language decides what a token's hint says, see `Syntax.tokenHint`. The box shows under
 * the token, or above it near the bottom of the window, follows it when the page scrolls, and
 * hides when the pointer leaves it.
 *
 * @typeParam N - The type of the nodes.
 */
export class TokenHint<N extends object> implements Component {
  readonly element = createElement("div", CLASS.tokenHint);
  readonly #tree: TreeView<N>;
  /** The token the hint is shown for. */
  #token: Element | null = null;

  /**
   * Creates the hint and listens to the pointer over the tree.
   *
   * @param tree - The view whose tokens get hints.
   * @param signal - Stops following the window when the view is closed.
   */
  constructor(tree: TreeView<N>, signal?: AbortSignal) {
    this.#tree = tree;
    this.element.setAttribute("role", "tooltip");
    this.element.hidden = true;
    tree.element.addEventListener("pointerover", (event) => {
      this.#showFor(event.target);
    });
    tree.element.addEventListener("pointerleave", () => {
      this.#hide();
    });
    window.addEventListener(
      "scroll",
      () => {
        if (this.#token) this.#place(this.#token);
      },
      { passive: true, signal },
    );
  }

  /**
   * Shows the hint of the token under the pointer, or hides the hint if it has none.
   *
   * @param target - The element the pointer entered.
   */
  #showFor(target: EventTarget | null): void {
    const token = target instanceof Element ? target : null;
    if (token && token === this.#token) return;
    const kind = token && HINTED.find(([className]) => token.classList.contains(className))?.[1];
    const block = kind && this.#tree.blockAt(token);
    const hint = block && this.#tree.syntax.tokenHint?.(block.node, kind, token.textContent);
    if (!token || !hint) {
      this.#hide();
      return;
    }
    this.#token = token;
    this.element.textContent = hint;
    this.element.hidden = false;
    this.#place(token);
  }

  /**
   * Puts the hint under its token, or above it if there is no room below.
   *
   * @param token - The token.
   */
  #place(token: Element): void {
    const box = token.getBoundingClientRect();
    const { offsetWidth: width, offsetHeight: height } = this.element;
    const left = Math.max(GAP, Math.min(box.left, document.documentElement.clientWidth - width - GAP));
    const fitsBelow = box.bottom + GAP + height <= window.innerHeight - GAP;
    this.element.style.left = `${String(left)}px`;
    this.element.style.top = `${String(fitsBelow ? box.bottom + GAP : box.top - GAP - height)}px`;
  }

  /** Hides the hint. */
  #hide(): void {
    this.#token = null;
    this.element.hidden = true;
  }
}
