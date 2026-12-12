/**
 * Called when an {@link Observable} changes.
 *
 * @typeParam T - The type of the value.
 */
export type Listener<T> = (value: T, previous: T) => void;

/**
 * A value that tells its subscribers when it changes.
 *
 * @remarks
 * Parts of the page that depend on shared state, such as the selected element or whether
 * Source view is open, subscribe to it instead of being updated one by one by whoever
 * changes the state.
 *
 * @typeParam T - The type of the value.
 */
export class Observable<T> {
  #value: T;
  readonly #listeners = new Set<Listener<T>>();

  /**
   * Creates an observable value.
   *
   * @param initial - The value it starts with.
   */
  constructor(initial: T) {
    this.#value = initial;
  }

  /**
   * The current value.
   *
   * @returns The value.
   */
  get value(): T {
    return this.#value;
  }

  /**
   * Changes the value and tells every subscriber. Setting the same value again does nothing.
   *
   * @param value - The new value.
   */
  set(value: T): void {
    if (Object.is(value, this.#value)) return;
    const previous = this.#value;
    this.#value = value;
    for (const listener of this.#listeners) listener(value, previous);
  }

  /**
   * Calls a listener on every change from now on, and once right away with the current value.
   *
   * @param listener - Called with the new and the previous value.
   * @returns A function that stops the calls.
   */
  subscribe(listener: Listener<T>): () => void {
    this.#listeners.add(listener);
    listener(this.#value, this.#value);
    return () => this.#listeners.delete(listener);
  }
}
