/**
 * Collects entries of the log and hands them on in batches, so a burst of clicks makes one write
 * to the database or one message to the background script instead of one each.
 *
 * A batch takes at most {@link MAX_ENTRIES_PER_MINUTE} entries a minute. A page that floods the
 * log, such as a local XHTML file whose own script clicks without end, can't fill the database
 * or keep the background script busy. What it drops is counted in one warning.
 *
 * @packageDocumentation
 */
import type { LogEntry } from "./entry";

/** How long an entry waits for others before its batch is handed on, in milliseconds. */
export const FLUSH_DELAY_MS = 1000;

/** A batch is handed on at once when it has this many entries. */
export const BATCH_SIZE = 100;

/** At most this many entries a minute are taken. Later ones are dropped until the minute is over. */
export const MAX_ENTRIES_PER_MINUTE = 6000;

/** How long the window of {@link MAX_ENTRIES_PER_MINUTE} is, in milliseconds. */
const MINUTE_MS = 60_000;

/** Entries waiting to be handed on together. */
export class EntryBatch {
  #entries: LogEntry[] = [];
  #timer: ReturnType<typeof setTimeout> | undefined;
  /** When the current minute of the limit started, in milliseconds since 1970. */
  #minuteStart = Number.NEGATIVE_INFINITY;
  /** How many entries were taken in the current minute. */
  #taken = 0;
  /** How many entries were dropped in the current minute, and the last of them. */
  #dropped: { count: number; last: LogEntry } | undefined;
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
   * once when it has {@link BATCH_SIZE}. Beyond {@link MAX_ENTRIES_PER_MINUTE} the entry is
   * dropped, and the first entry of the next minute comes after a warning that counts them.
   *
   * @param entry - The entry.
   */
  add(entry: LogEntry): void {
    if (entry.time - this.#minuteStart >= MINUTE_MS) this.#startMinute(entry.time);
    if (this.#taken >= MAX_ENTRIES_PER_MINUTE) {
      this.#dropped = { count: (this.#dropped?.count ?? 0) + 1, last: entry };
      return;
    }
    this.#taken += 1;
    this.#push(entry);
  }

  /**
   * Starts a new minute of the limit, with a warning about the entries dropped in the last one.
   *
   * @param time - When the new minute starts, in milliseconds since 1970.
   */
  #startMinute(time: number): void {
    this.#minuteStart = time;
    this.#taken = 0;
    const dropped = this.#dropped;
    this.#dropped = undefined;
    if (!dropped) return;
    const { count, last } = dropped;
    this.#push({
      ...last,
      level: "warning",
      category: "log",
      message: `Dropped ${String(count)} entries, as more than ${String(MAX_ENTRIES_PER_MINUTE)} came in a minute`,
      properties: { count, until: last.time },
    });
  }

  /**
   * Puts an entry in the batch, and hands the batch on when it is full or a while later.
   *
   * @param entry - The entry.
   */
  #push(entry: LogEntry): void {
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
