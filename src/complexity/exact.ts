// TODO: Define exact complexity metric contracts.
export interface ComplexityExactSpec {}

import { BigRational } from '../core/bigRational';
import { InvariantViolationError } from '../core/errors';
import { toMonzoAutoBasis } from '../convert/exact/rational';
import { Monzo } from '../ji/types';
import { ExactIntervalComplexity } from './types';

export function exactComplexityOfMonzo(monzo: Monzo): ExactIntervalComplexity {
  if (monzo.basis.primes.length !== monzo.exponents.length) {
    throw new InvariantViolationError(
      'Monzo exponent vector length must match basis length.',
    );
  }

  let supportSize = 0;
  let maxAbsExponent = 0n;
  let maxNumeratorExponent = 0n;
  let maxDenominatorExponent = 0n;

  for (let i = 0; i < monzo.exponents.length; i += 1) {
    const exponent = monzo.exponents[i];
    if (exponent === undefined) {
      throw new InvariantViolationError(
        'Monzo exponent vector contains an undefined entry.',
      );
    }

    if (exponent !== 0n) {
      supportSize += 1;
    }

    const absExponent = exponent < 0n ? -exponent : exponent;
    if (absExponent > maxAbsExponent) {
      maxAbsExponent = absExponent;
    }

    if (exponent > maxNumeratorExponent) {
      maxNumeratorExponent = exponent;
    }

    const denominatorExponent = exponent < 0n ? -exponent : 0n;
    if (denominatorExponent > maxDenominatorExponent) {
      maxDenominatorExponent = denominatorExponent;
    }
  }

  return {
    supportSize,
    maxAbsExponent,
    maxNumeratorExponent,
    maxDenominatorExponent,
  };
}

export function exactComplexityOfBigRational(
  ratio: BigRational,
): ExactIntervalComplexity {
  if (ratio.num <= 0n) {
    throw new InvariantViolationError(
      'Exact complexity is defined only for strictly positive intervals.',
    );
  }

  const { monzo } = toMonzoAutoBasis(ratio);
  return exactComplexityOfMonzo(monzo);
}
