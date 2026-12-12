/**
 * Checks of values whose type isn't known, such as what was read back from storage or sent in a
 * message. A reader states what it accepts with these, instead of testing each property by hand.
 *
 * @packageDocumentation
 */

/** Tells whether a value is of a type, and narrows it to that type. */
export type Guard<T> = (value: unknown) => value is T;

/**
 * A guard for each property of an object type, which is how a stored object of that type is
 * checked. Every property needs one, so a new property can't be left unchecked.
 */
export type Schema<T> = { readonly [K in keyof T]-?: Guard<T[K]> };

/**
 * Tells whether a value is an object whose properties can be read, such as a parsed JSON object.
 *
 * @param value - The value.
 * @returns Whether it is an object and not null.
 */
export function isObject(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null;
}

/**
 * Tells whether a value is true or false.
 *
 * @param value - The value.
 * @returns Whether it is a boolean.
 */
export function isBoolean(value: unknown): value is boolean {
  return typeof value === "boolean";
}

/**
 * Tells whether a value is a string.
 *
 * @param value - The value.
 * @returns Whether it is a string.
 */
export function isString(value: unknown): value is string {
  return typeof value === "string";
}

/**
 * Tells whether a value is a string with at least one character.
 *
 * @param value - The value.
 * @returns Whether it is a string that isn't empty.
 */
export function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value !== "";
}

/**
 * Tells whether a value is a number other than NaN and the infinities.
 *
 * @param value - The value.
 * @returns Whether it is a finite number.
 */
export function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

/**
 * Makes a guard for one of a list of choices.
 *
 * @param choices - The values allowed.
 * @returns A guard that accepts exactly these values.
 */
export function oneOf<T>(choices: readonly T[]): Guard<T> {
  return (value): value is T => (choices as readonly unknown[]).includes(value);
}

/**
 * Makes a guard for a whole number within a range.
 *
 * @param range - The smallest and the largest number allowed.
 * @returns A guard that accepts the whole numbers from `min` to `max`.
 */
export function wholeNumberIn(range: { readonly min: number; readonly max: number }): Guard<number> {
  return (value): value is number =>
    typeof value === "number" && Number.isInteger(value) && value >= range.min && value <= range.max;
}

/**
 * Keeps the properties of an object that pass their checks, and leaves the others out.
 *
 * @param stored - What was stored, which may be anything.
 * @param schema - The check of each property.
 * @returns The valid properties. None if `stored` isn't an object.
 */
export function pickValid<T extends object>(stored: unknown, schema: Schema<T>): Partial<T> {
  if (!isObject(stored)) return {};
  const checks: [string, Guard<unknown>][] = Object.entries(schema);
  const valid = checks.filter(([key, isValid]) => Object.hasOwn(stored, key) && isValid(stored[key]));
  return Object.fromEntries(valid.map(([key]) => [key, stored[key]])) as Partial<T>;
}
