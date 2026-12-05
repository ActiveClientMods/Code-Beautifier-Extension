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
  return parseFloat(readToken(name)) || 0
}

/**
 * Reads a custom property of the page root.
 *
 * @param name - The custom property.
 * @returns Its value, trimmed.
 */
function readToken(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim()
}

/**
 * Lets elements that just appeared fade in and slide a few pixels down into place.
 *
 * @param elements - The elements, such as the children of an element that was unfolded.
 */
export function revealIn(...elements: readonly Element[]): void {
  const duration = durationOf("--duration-slow")
  if (duration === 0) return
  const easing = readToken("--ease-out")
  for (const element of elements) {
    element.animate(
      [
        { opacity: 0, translate: "0 -4px" },
        { opacity: 1, translate: "0 0" },
      ],
      { duration, easing },
    )
  }
}

/**
 * Changes the page with a cross-fade from the old state to the new one.
 *
 * @remarks
 * Uses the View Transitions API. The stylesheet decides what fades and what stays still.
 * With reduced motion the change happens at once.
 *
 * @param update - Changes the page.
 */
export function withViewTransition(update: () => void): void {
  if (durationOf("--duration") === 0) update()
  else document.startViewTransition(update)
}
