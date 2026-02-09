// TODO: Define factoring contracts.
export interface BasisFactorSpec {}

import { InvariantViolationError } from '../core/errors';

export interface PrimeExponent {
  prime: bigint;
  exponent: bigint;
}

export interface IntegerFactorization {
  input: bigint;
  factors: readonly PrimeExponent[];
}

export function factorInteger(n: bigint): IntegerFactorization {
  if (n <= 0n) {
    throw new InvariantViolationError(
      'Factorization input must be a strictly positive integer.',
    );
  }

  if (n === 1n) {
    return {
      input: 1n,
      factors: [],
    };
  }

  const factors: PrimeExponent[] = [];
  let remainder = n;

  let exponentOfTwo = 0n;
  while (remainder % 2n === 0n) {
    exponentOfTwo += 1n;
    remainder /= 2n;
  }
  if (exponentOfTwo > 0n) {
    factors.push({ prime: 2n, exponent: exponentOfTwo });
  }

  for (
    let divisor = 3n;
    divisor * divisor <= remainder;
    divisor += 2n
  ) {
    let exponent = 0n;
    while (remainder % divisor === 0n) {
      exponent += 1n;
      remainder /= divisor;
    }

    if (exponent > 0n) {
      factors.push({ prime: divisor, exponent });
    }
  }

  if (remainder > 1n) {
    factors.push({ prime: remainder, exponent: 1n });
  }

  return {
    input: n,
    factors,
  };
}
