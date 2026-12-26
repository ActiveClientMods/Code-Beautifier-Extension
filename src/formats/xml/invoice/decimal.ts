/** A number in a file: digits with an optional sign and decimal point, as XML Schema writes decimals. */
const DECIMAL = /^([+-]?)(\d*)(?:\.(\d*))?$/;

/**
 * An exact decimal number.
 *
 * @remarks
 * Amounts of money are added and compared as they are written. Floating point numbers can't do
 * that: there, 0.1 + 0.2 is not 0.3.
 */
export class Decimal {
  /** Zero. */
  static readonly ZERO = new Decimal(0n, 0);

  /** All digits of the number, without the decimal point. */
  readonly #digits: bigint;
  /** How many of the digits are after the decimal point. */
  readonly #scale: number;

  /**
   * Creates a number from its digits.
   *
   * @param digits - All its digits.
   * @param scale - How many of them are after the decimal point.
   */
  private constructor(digits: bigint, scale: number) {
    this.#digits = digits;
    this.#scale = scale;
  }

  /**
   * Reads a number.
   *
   * @param text - The text, such as `1190.00` or `-5`.
   * @returns The number, or null if the text is not one, such as `1.190,00`.
   */
  static parse(text: string): Decimal | null {
    const [, sign = "", whole = "", fraction = ""] = DECIMAL.exec(text.trim()) ?? [];
    if (!whole && !fraction) return null;
    const digits = BigInt(whole + fraction);
    return new Decimal(sign === "-" ? -digits : digits, fraction.length);
  }

  /**
   * Adds a number.
   *
   * @param other - The other number.
   * @returns The sum.
   */
  plus(other: Decimal): Decimal {
    const scale = Math.max(this.#scale, other.#scale);
    return new Decimal(this.#digitsAt(scale) + other.#digitsAt(scale), scale);
  }

  /**
   * Subtracts a number.
   *
   * @param other - The other number.
   * @returns The difference.
   */
  minus(other: Decimal): Decimal {
    return this.plus(new Decimal(-other.#digits, other.#scale));
  }

  /**
   * Multiplies by a number.
   *
   * @param other - The other number.
   * @returns The product.
   */
  times(other: Decimal): Decimal {
    return new Decimal(this.#digits * other.#digits, this.#scale + other.#scale);
  }

  /**
   * Divides by a number and rounds to two decimals.
   *
   * @param other - The other number, not zero.
   * @returns The quotient.
   */
  dividedBy(other: Decimal): Decimal {
    const numerator = this.#digits * 10n ** BigInt(other.#scale + 2);
    const denominator = other.#digits * 10n ** BigInt(this.#scale);
    return new Decimal(roundedQuotient(numerator, denominator), 2);
  }

  /**
   * Rounds to two decimals.
   *
   * @returns The rounded number.
   */
  rounded(): Decimal {
    return this.dividedBy(new Decimal(1n, 0));
  }

  /**
   * Returns the number without its sign.
   *
   * @returns The number, zero or more.
   */
  abs(): Decimal {
    return this.#digits < 0n ? new Decimal(-this.#digits, this.#scale) : this;
  }

  /**
   * Compares with a number.
   *
   * @param other - The other number.
   * @returns Less than zero if this number is smaller, zero if both are equal, more if it is larger.
   */
  compare(other: Decimal): number {
    const difference = this.minus(other).#digits;
    return difference < 0n ? -1 : difference > 0n ? 1 : 0;
  }

  /**
   * Writes the number with at least two decimals.
   *
   * @returns The number, such as `1190.00`.
   */
  toString(): string {
    const scale = Math.max(this.#scale, 2);
    const digits = this.abs()
      .#digitsAt(scale)
      .toString()
      .padStart(scale + 1, "0");
    return `${this.#digits < 0n ? "-" : ""}${digits.slice(0, -scale)}.${digits.slice(-scale)}`;
  }

  /**
   * Returns the digits with more decimals.
   *
   * @param scale - How many decimals, at least as many as the number has.
   * @returns The digits.
   */
  #digitsAt(scale: number): bigint {
    return this.#digits * 10n ** BigInt(scale - this.#scale);
  }
}

/**
 * Divides whole numbers and rounds halves up, as XPath does: 2.5 to 3 and -2.5 to -2.
 *
 * @param numerator - The number to divide.
 * @param denominator - The number to divide by, not zero.
 * @returns The rounded quotient.
 */
function roundedQuotient(numerator: bigint, denominator: bigint): bigint {
  const [top, bottom] = denominator < 0n ? [-numerator, -denominator] : [numerator, denominator];
  const doubled = 2n * top + bottom;
  const quotient = doubled / (2n * bottom);
  return doubled < 0n && doubled % (2n * bottom) !== 0n ? quotient - 1n : quotient;
}
