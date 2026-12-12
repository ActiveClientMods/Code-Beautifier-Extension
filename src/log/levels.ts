/**
 * The levels the log can be set to on the settings page.
 *
 * @packageDocumentation
 */

/**
 * How much the extension logs, from nothing to everything, in the order the settings page shows
 * them. Each level keeps the records of its own severity and every more severe one: `warning`
 * keeps warnings, errors and fatal errors.
 */
export const LOG_LEVEL_CHOICES = ["off", "error", "warning", "info", "debug", "trace"] as const;

/** How much the extension logs: nothing, or the records of a severity and every more severe one. */
export type LogThreshold = (typeof LOG_LEVEL_CHOICES)[number];
