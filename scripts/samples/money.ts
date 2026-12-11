/**
 * Amounts of money in whole cents, and quantities in tenths, as invoices write them.
 *
 * @packageDocumentation
 */

/**
 * Divides whole numbers and rounds half up, as invoices do.
 *
 * @param numerator - A number of zero or more.
 * @param denominator - A number of more than zero.
 * @returns The rounded quotient.
 */
export function divideRoundingHalfUp(numerator: number, denominator: number): number {
  return Math.floor((2 * numerator + denominator) / (2 * denominator))
}

/**
 * Writes an amount of money.
 *
 * @param cents - The amount in cents.
 * @returns For example `1249.00`.
 */
export function money(cents: number): string {
  const sign = cents < 0 ? "-" : ""
  const absolute = Math.abs(cents)
  return `${sign}${Math.floor(absolute / 100)}.${String(absolute % 100).padStart(2, "0")}`
}

/**
 * Writes a quantity given in tenths.
 *
 * @param tenths - The quantity in tenths.
 * @returns For example `2.5` or `10`.
 */
export function quantity(tenths: number): string {
  return tenths % 10 === 0 ? String(tenths / 10) : `${Math.floor(tenths / 10)}.${tenths % 10}`
}
