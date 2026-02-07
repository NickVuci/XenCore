/**
 * Returns the absolute value of a bigint.
 */
export const abs = (a: bigint): bigint => {
  return a < 0n ? -a : a;
};

/**
 * Returns the sign of a bigint as -1, 0, or 1.
 */
export const sign = (a: bigint): -1 | 0 | 1 => {
  if (a === 0n) {
    return 0;
  }
  return a < 0n ? -1 : 1;
};

/**
 * Computes gcd(a, b) using Euclid's algorithm.
 * By convention in this library, gcd(0, 0) = 0.
 */
export const gcd = (a: bigint, b: bigint): bigint => {
  let x = abs(a);
  let y = abs(b);

  while (y !== 0n) {
    const remainder = x % y;
    x = y;
    y = remainder;
  }

  return x;
};

/**
 * Computes least common multiple.
 * Returns 0 when either operand is 0.
 */
export const lcm = (a: bigint, b: bigint): bigint => {
  if (a === 0n || b === 0n) {
    return 0n;
  }

  const divisor = gcd(a, b);
  return abs((a / divisor) * b);
};

/**
 * Returns true when a bigint is divisible by 2.
 */
export const isEven = (a: bigint): boolean => {
  return a % 2n === 0n;
};

/**
 * Normalizes a rational sign so the denominator is non-negative.
 * Denominator value is not validated here (including zero).
 */
export const normalizeSign = (
  num: bigint,
  den: bigint,
): { num: bigint; den: bigint } => {
  if (den < 0n) {
    return { num: -num, den: -den };
  }

  return { num, den };
};
