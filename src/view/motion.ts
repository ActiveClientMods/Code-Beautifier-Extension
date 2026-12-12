import { CLASS } from "./classes";

/** Jumps closer together than this, such as quick clicks or a held key, do not scroll smoothly, in milliseconds. */
const QUICK_JUMPS = 400;

/** Cancels the glow that is still waiting for its scroll to end, if there is one. */
let cancelPendingGlow: (() => void) | undefined;
/** When the last jump started, from `performance.now()`. */
let lastJumpAt = -Infinity;

/**
 * Reads a duration token of the page in milliseconds.
 *
 * @remarks
 * Animations started from script take their timing from the CSS tokens, so the reduced
 * motion setting, which sets the durations to 0, switches them off as well.
 *
 * @param name - The custom property, such as `--duration`.
 * @returns The duration, 0 if motion is reduced.
 */
function durationOf(name: string): number {
  return parseFloat(readToken(name)) || 0;
}

/**
 * Reads a custom property of the page root.
 *
 * @param name - The custom property.
 * @returns Its value, trimmed.
 */
function readToken(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

/**
 * Lets elements that just appeared fade in and slide a few pixels down into place.
 *
 * @param elements - The elements, such as the children of an element that was unfolded.
 */
export function revealIn(...elements: readonly Element[]): void {
  const duration = durationOf("--duration-slow");
  if (duration === 0) return;
  const easing = readToken("--ease-out");
  for (const element of elements) {
    element.animate(
      [
        { opacity: 0, translate: "0 -4px" },
        { opacity: 1, translate: "0 0" },
      ],
      { duration, easing },
    );
  }
}

/**
 * Scrolls a line to the middle of the window and lets it glow once it is there.
 *
 * @remarks
 * The glow starts when the scroll ends, so it is seen in full, and fades into the line's own
 * background. A line that stays highlighted, such as the current search match, keeps its
 * highlight after the glow. A newer jump cancels a glow that has not started yet.
 *
 * A jump that comes while the last one still scrolls, or soon after it, goes there at once.
 * Each smooth scroll starts slowly, so quick jumps that each start a new one fall further and
 * further behind and then race to catch up.
 *
 * @param line - The line to go to.
 * @param color - The custom property with the colour the glow starts from, such as `--glow-match`.
 * @param focus - The part of the line to bring to the middle instead, such as a search hit in a
 *   line too long to fit the window.
 */
export function arriveAt(line: HTMLElement, color: string, focus?: Range): void {
  const now = performance.now();
  const behavior: ScrollBehavior = cancelPendingGlow || now - lastJumpAt < QUICK_JUMPS ? "instant" : "auto";
  lastJumpAt = now;
  cancelPendingGlow?.();
  cancelPendingGlow = undefined;
  const target = focus ? rangeTarget(focus) : lineTarget(line);
  window.scrollTo({ ...target, behavior });
  const duration = durationOf("--duration-slow") * 2;
  if (duration === 0) return;
  const startGlow = (): void => {
    cancelPendingGlow = undefined;
    glow(line, color, duration);
  };
  // The page is there when it needed no scroll or scrolled at once, otherwise it says when it gets there
  if (isScrolledTo(target)) startGlow();
  else cancelPendingGlow = onScrollEnd(startGlow);
}

/** Where the page is scrolled to, in CSS pixels from its top left corner. */
interface ScrollPosition {
  /** How far the page is scrolled down. */
  readonly top: number;
  /** How far the page is scrolled to the right. */
  readonly left: number;
}

/**
 * Tells where the page scrolls to bring a line to the middle, as `scrollIntoView` with
 * `block: "center"` does: the line's scroll margins and the page's scroll padding count.
 * Sideways it scrolls only as far as needed to show the line.
 *
 * @param line - The line.
 * @returns The position, within the page's scroll range.
 */
function lineTarget(line: HTMLElement): ScrollPosition {
  const style = getComputedStyle(line);
  const rect = line.getBoundingClientRect();
  const box = {
    top: rect.top - lengthOf(style.scrollMarginTop),
    bottom: rect.bottom + lengthOf(style.scrollMarginBottom),
    left: rect.left - lengthOf(style.scrollMarginLeft),
    right: rect.right + lengthOf(style.scrollMarginRight),
  };
  const port = scrollPort();
  return clampToPage({
    top: window.scrollY + (box.top + box.bottom) / 2 - (port.top + port.bottom) / 2,
    left: window.scrollX + nearestShift(box.left, box.right, port.left, port.right),
  });
}

/**
 * Tells where the page scrolls to bring a range to the middle. Sideways it only scrolls if the
 * range is out of view, as when lines do not wrap, and then to its middle as well.
 *
 * @param range - The range.
 * @returns The position, within the page's scroll range.
 */
function rangeTarget(range: Range): ScrollPosition {
  const rect = range.getBoundingClientRect();
  const port = scrollPort();
  const outside = rect.left < port.left || rect.right > port.right;
  return clampToPage({
    top: window.scrollY + (rect.top + rect.bottom) / 2 - (port.top + port.bottom) / 2,
    left: outside ? window.scrollX + (rect.left + rect.right) / 2 - (port.left + port.right) / 2 : window.scrollX,
  });
}

/**
 * Tells how far `inline: "nearest"` moves a box sideways: not at all when it is in view or
 * covers the view, otherwise until the edge nearest to it is in view.
 *
 * @param left - The left edge of the box.
 * @param right - The right edge of the box.
 * @param portLeft - The left edge of the view.
 * @param portRight - The right edge of the view.
 * @returns How far to scroll to the right, negative to the left.
 */
function nearestShift(left: number, right: number, portLeft: number, portRight: number): number {
  const wider = right - left > portRight - portLeft;
  if ((left >= portLeft && right <= portRight) || (left < portLeft && right > portRight)) return 0;
  if ((left < portLeft && !wider) || (right > portRight && wider)) return left - portLeft;
  return right - portRight;
}

/**
 * Tells which part of the window shows the page once its scroll padding is taken off, such as
 * the room the status bar takes.
 *
 * @returns Its edges, in the window's coordinates.
 */
function scrollPort(): { top: number; bottom: number; left: number; right: number } {
  const root = document.documentElement;
  const style = getComputedStyle(root);
  return {
    top: lengthOf(style.scrollPaddingTop),
    bottom: root.clientHeight - lengthOf(style.scrollPaddingBottom),
    left: lengthOf(style.scrollPaddingLeft),
    right: root.clientWidth - lengthOf(style.scrollPaddingRight),
  };
}

/**
 * Keeps a scroll position within how far the page can scroll.
 *
 * @param position - The position.
 * @returns The nearest position the page can scroll to.
 */
function clampToPage({ top, left }: ScrollPosition): ScrollPosition {
  const root = document.documentElement;
  const within = (value: number, max: number): number => Math.min(Math.max(value, 0), Math.max(max, 0));
  return {
    top: within(top, root.scrollHeight - root.clientHeight),
    left: within(left, root.scrollWidth - root.clientWidth),
  };
}

/**
 * Tells whether the page is scrolled to a position, give or take a pixel.
 *
 * @param position - The position.
 * @returns Whether it is.
 */
function isScrolledTo({ top, left }: ScrollPosition): boolean {
  return Math.abs(window.scrollY - top) < 1 && Math.abs(window.scrollX - left) < 1;
}

/**
 * Reads a computed length in pixels, such as a scroll margin. `auto` counts as none.
 *
 * @param value - The computed value, such as `12px`.
 * @returns The length.
 */
function lengthOf(value: string): number {
  return parseFloat(value) || 0;
}

/**
 * Lets a line glow in a colour that fades into its own background.
 *
 * @remarks
 * While it glows, the line's transitions are off, because a running transition would hide
 * the start of the animation.
 *
 * @param line - The line.
 * @param color - The custom property with the starting colour.
 * @param duration - How long the glow takes, in milliseconds.
 */
function glow(line: HTMLElement, color: string, duration: number): void {
  line.classList.add(CLASS.arriving);
  const animation = line.animate([{ backgroundColor: `var(${color})`, offset: 0 }], {
    duration,
    easing: readToken("--ease-in-out"),
  });
  const done = (): void => {
    line.classList.remove(CLASS.arriving);
  };
  animation.addEventListener("finish", done);
  animation.addEventListener("cancel", done);
}

/**
 * Runs a callback once the page has stopped scrolling.
 *
 * @param callback - What to run.
 * @returns A function that cancels the callback.
 */
function onScrollEnd(callback: () => void): () => void {
  const listening = new AbortController();
  document.addEventListener(
    "scrollend",
    () => {
      listening.abort();
      callback();
    },
    { signal: listening.signal },
  );
  return () => {
    listening.abort();
  };
}

/**
 * Changes the page with a cross-fade from the old state to the new one.
 *
 * @remarks
 * Uses the View Transitions API. The stylesheet decides what fades and what stays still.
 * With reduced motion, or in a browser without the API such as Firefox before 144, the change
 * happens at once.
 *
 * @param update - Changes the page.
 */
export function withViewTransition(update: () => void): void {
  if (durationOf("--duration") === 0 || !("startViewTransition" in document)) update();
  else document.startViewTransition(update);
}
