import { CLASS } from "./classes"

/** How long to wait for a scroll to start before taking it that none is needed, in milliseconds. */
const SCROLL_START_WAIT = 60
/** The longest a scroll is waited for, in case its end is never reported, in milliseconds. */
const SCROLL_END_WAIT = 1500
/** Jumps closer together than this, such as quick clicks or a held key, do not scroll smoothly, in milliseconds. */
const QUICK_JUMPS = 400

/** Cancels the glow that is still waiting for its scroll to end, if there is one. */
let cancelPendingGlow: (() => void) | undefined
/** When the last jump started, from `performance.now()`. */
let lastJumpAt = -Infinity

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
  const now = performance.now()
  const behavior: ScrollBehavior = cancelPendingGlow || now - lastJumpAt < QUICK_JUMPS ? "instant" : "auto"
  lastJumpAt = now
  cancelPendingGlow?.()
  if (focus) centerInWindow(focus, behavior)
  else line.scrollIntoView({ block: "center", behavior })
  const duration = durationOf("--duration-slow") * 2
  if (duration === 0) return
  cancelPendingGlow = afterScroll(() => {
    glow(line, color, duration)
  })
}

/**
 * Scrolls a range to the middle of the window. Sideways, it only scrolls if the range is
 * out of view, as when lines do not wrap.
 *
 * @param range - The range.
 * @param behavior - Whether it scrolls smoothly, as the page does, or at once.
 */
function centerInWindow(range: Range, behavior: ScrollBehavior): void {
  const rect = range.getBoundingClientRect()
  const outside = rect.left < 0 || rect.right > window.innerWidth
  window.scrollTo({
    top: window.scrollY + rect.top + rect.height / 2 - window.innerHeight / 2,
    left: outside ? window.scrollX + rect.left + rect.width / 2 - window.innerWidth / 2 : window.scrollX,
    behavior,
  })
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
  line.classList.add(CLASS.arriving)
  const animation = line.animate([{ backgroundColor: `var(${color})`, offset: 0 }], {
    duration,
    easing: readToken("--ease-in-out"),
  })
  const done = (): void => {
    line.classList.remove(CLASS.arriving)
  }
  animation.addEventListener("finish", done)
  animation.addEventListener("cancel", done)
}

/**
 * Runs a callback once the page has stopped scrolling, or soon if it does not scroll at all.
 *
 * @param callback - What to run.
 * @returns A function that cancels the callback.
 */
function afterScroll(callback: () => void): () => void {
  let scrolled = false
  const timers: ReturnType<typeof setTimeout>[] = []
  const onScroll = (): void => {
    scrolled = true
  }
  const cleanUp = (): void => {
    document.removeEventListener("scroll", onScroll)
    document.removeEventListener("scrollend", finish)
    for (const timer of timers) clearTimeout(timer)
    cancelPendingGlow = undefined
  }
  const finish = (): void => {
    cleanUp()
    callback()
  }
  document.addEventListener("scroll", onScroll, { passive: true })
  document.addEventListener("scrollend", finish)
  timers.push(
    setTimeout(() => {
      if (!scrolled) finish()
    }, SCROLL_START_WAIT),
    setTimeout(finish, SCROLL_END_WAIT),
  )
  return cleanUp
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
  if (durationOf("--duration") === 0 || !("startViewTransition" in document)) update()
  else document.startViewTransition(update)
}
