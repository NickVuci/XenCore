import { describe, expect, it } from 'vitest';

import { BigRational } from './src/core/bigRational';
import { InvariantViolationError } from './src/core/errors';
import { createPrimeBasis } from './src/basis/basis';
import { createMonzo } from './src/ji/types';
import {
  exactComplexityOfBigRational,
  exactComplexityOfMonzo,
} from './src/complexity/exact';

describe('complexity/exact phase 2C', () => {
  it('computes explicit aggregate and directional bounds from monzo', () => {
    const basis = createPrimeBasis([2n, 3n, 5n, 7n]);
    const monzo = createMonzo(basis, [-2n, 2n, 1n, -1n]);

    expect(exactComplexityOfMonzo(monzo)).toEqual({
      supportSize: 4,
      maxAbsExponent: 2n,
      maxNumeratorExponent: 2n,
      maxDenominatorExponent: 2n,
    });
  });

  it('computes complexity from positive rationals', () => {
    const ratio = BigRational.from(45n, 28n);
    expect(exactComplexityOfBigRational(ratio)).toEqual({
      supportSize: 4,
      maxAbsExponent: 2n,
      maxNumeratorExponent: 2n,
      maxDenominatorExponent: 2n,
    });
  });

  it('handles unison complexity as empty support', () => {
    expect(exactComplexityOfBigRational(BigRational.from(1n, 1n))).toEqual({
      supportSize: 0,
      maxAbsExponent: 0n,
      maxNumeratorExponent: 0n,
      maxDenominatorExponent: 0n,
    });
  });

  it('rejects non-positive intervals', () => {
    expect(() => exactComplexityOfBigRational(BigRational.from(0n, 1n))).toThrow(
      InvariantViolationError,
    );
    expect(() => exactComplexityOfBigRational(BigRational.from(-3n, 2n))).toThrow(
      InvariantViolationError,
    );
  });
});
