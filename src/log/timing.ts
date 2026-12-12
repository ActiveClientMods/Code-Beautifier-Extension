/**
 * Times the steps of the extension, such as parsing a file or drawing its tree, for the log.
 *
 * @packageDocumentation
 */
import type { Logger } from "@logtape/logtape";

/**
 * Runs a step and logs how long it took, at `trace`.
 *
 * @remarks
 * While the logger doesn't log at `trace`, the step runs as it is, without a clock read, so
 * timing can stay around steps that run often.
 *
 * @typeParam T - What the step returns.
 * @param log - The logger of the part the step belongs to.
 * @param step - What the step does, such as `Drew the tree`.
 * @param run - The step.
 * @param properties - What else describes the step, such as the number of lines.
 * @returns What the step returned.
 */
export function timed<T>(log: Logger, step: string, run: () => T, properties: Record<string, unknown> = {}): T {
  if (!log.isEnabledFor("trace")) return run();
  const started = performance.now();
  const result = run();
  log.trace("{step} in {ms} ms", { step, ms: roundedMs(performance.now() - started), ...properties });
  return result;
}

/**
 * Rounds a time to a tenth of a millisecond, as fine as browsers measure it.
 *
 * @param ms - The time in milliseconds.
 * @returns The rounded time.
 */
export function roundedMs(ms: number): number {
  return Math.round(ms * 10) / 10;
}
