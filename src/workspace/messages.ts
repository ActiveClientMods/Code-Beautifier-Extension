/** The page of the workspace, within the extension. */
export const WORKSPACE_PAGE = "workspace.html"

/** Asks an open workspace to come to the front. It answers true. */
export const FOCUS_WORKSPACE = { type: "focus-workspace" } as const

/**
 * Tells whether a message asks the workspace to come to the front.
 *
 * @param message - The message.
 * @returns Whether it does.
 */
export function isFocusRequest(message: unknown): boolean {
  return (
    typeof message === "object" && message !== null && (message as { type?: unknown }).type === FOCUS_WORKSPACE.type
  )
}
