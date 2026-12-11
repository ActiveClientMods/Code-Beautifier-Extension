/**
 * A seeded source of random numbers, so generated samples never change by accident.
 *
 * @packageDocumentation
 */

/** A seeded source of random numbers (mulberry32), so generated files never change by accident. */
export class Random {
  #state: number

  /**
   * Creates a generator.
   *
   * @param seed - Where the sequence starts.
   */
  constructor(seed: number) {
    this.#state = seed >>> 0
  }

  /**
   * Returns the next number.
   *
   * @returns A number from 0 up to, but not including, 1.
   */
  next(): number {
    this.#state = (this.#state + 0x6d2b79f5) >>> 0
    let t = this.#state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296
  }

  /**
   * Returns a whole number in a range.
   *
   * @param min - The smallest possible number.
   * @param max - The largest possible number.
   * @returns A number from `min` to `max`, both included.
   */
  int(min: number, max: number): number {
    return min + Math.floor(this.next() * (max - min + 1))
  }

  /**
   * Returns one of the items, each as likely as the others.
   *
   * @typeParam T - The type of the items.
   * @param items - The items to pick from.
   * @returns The item.
   * @throws When there are no items.
   */
  pick<T>(items: readonly T[]): T {
    const item = items[this.int(0, items.length - 1)]
    if (item === undefined) throw new Error("Nothing to pick from")
    return item
  }

  /**
   * Returns one of the items, picked by weight.
   *
   * @typeParam T - The type of the items.
   * @param items - The items with their weights.
   * @returns The item.
   * @throws When there are no items.
   */
  weighted<T>(items: readonly (readonly [item: T, weight: number])[]): T {
    let rest = this.next() * items.reduce((sum, [, weight]) => sum + weight, 0)
    for (const [item, weight] of items) {
      rest -= weight
      if (rest < 0) return item
    }
    const last = items.at(-1)
    if (!last) throw new Error("Nothing to pick from")
    return last[0]
  }

  /**
   * Returns true with the given probability.
   *
   * @param probability - From 0 (never) to 1 (always).
   * @returns Whether it happened.
   */
  chance(probability: number): boolean {
    return this.next() < probability
  }
}
