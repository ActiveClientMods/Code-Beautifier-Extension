/**
 * Collects entries of the log and hands them on in batches, so a burst of clicks makes one write
 * to the database or one message to the background script instead of one each.
 *
 * @packageDocumentation
 */
import type { LogEntry } from "./entry";

/** How long an entry waits for others before its batch is handed on, in milliseconds. */
export const FLUSH_DELAY_MS = 1000;

/** A batch is handed on at once when it has this many entries. */
export const BATCH_SIZE = 100;

/** Entries waiting to be handed on together. */
export class EntryBatch {
  #entries: LogEntry[] = [];
  #timer: ReturnType<typeof setTimeout> | undefined;
  /** Whether a failed delivery was reported in the console, which happens only once. */
  #hasReported = false;
  readonly #deliver: (entries: readonly LogEntry[]) => Promise<unknown>;

  /**
   * Creates an empty batch.
   *
   * @param deliver - Hands entries on, such as by storing them.
   */
  constructor(deliver: (entries: readonly LogEntry[]) => Promise<unknown>) {
    this.#deliver = deliver;
  }

  /**
   * Adds an entry. The batch is handed on {@link FLUSH_DELAY_MS} after its first entry, or at
   * once when it has {@link BATCH_SIZE}.
   *
   * @param entry - The entry.
   */
  add(entry: LogEntry): void {
    this.#entries.push(entry);
    if (this.#entries.length >= BATCH_SIZE) void this.flush();
    else this.#timer ??= setTimeout(() => void this.flush(), FLUSH_DELAY_MS);
  }

  /**
   * Hands on the entries that wait, now.
   *
   * @remarks
   * Entries that can't be handed on are dropped, and the first failure is reported in the
   * console. It can't be logged, since the log is what failed.
   *
   * @returns A promise that settles once they are handed on, or dropped.
   */
  async flush(): Promise<void> {
    clearTimeout(this.#timer);
    this.#timer = undefined;
    const entries = this.#entries;
    if (entries.length === 0) return;
    this.#entries = [];
    try {
      await this.#deliver(entries);
    } catch (error) {
      if (this.#hasReported) return;
      this.#hasReported = true;
      console.warn("Code Language Beautifier could not keep its log", error);
    }
  }
}
