import { describe, expect, it } from 'vitest';

import { createPrimeBasis } from './src/basis/basis';
import { BigRational } from './src/core/bigRational';
import { InvariantViolationError } from './src/core/errors';
import {
  classifyJiInterval,
  classifyJiIntervalInSubgroup,
  isInPrimeSubgroup,
  primeLimitOfBigRational,
} from './src/ji/classify';

describe('ji/classify phase 2C', () => {
  it('computes prime limit from exact prime structure', () => {
    expect(primeLimitOfBigRational(BigRational.from(45n, 28n))).toBe(7n);
    expect(primeLimitOfBigRational(BigRational.from(1n, 1n))).toBe(1n);
  });

  it('enforces strict subgroup membership', () => {
    const subgroup235 = createPrimeBasis([2n, 3n, 5n]);

    expect(isInPrimeSubgroup(BigRational.from(45n, 32n), subgroup235)).toBe(true);
    expect(isInPrimeSubgroup(BigRational.from(7n, 4n), subgroup235)).toBe(false);
  });

  it('provides unified exact classification outputs', () => {
    const ratio = BigRational.from(45n, 32n);

    expect(classifyJiInterval(ratio)).toEqual({
      oddLimit: 45n,
      primeLimit: 5n,
      complexity: {
        supportSize: 3,
        maxAbsExponent: 5n,
        maxNumeratorExponent: 2n,
        maxDenominatorExponent: 5n,
      },
    });
  });

  it('provides subgroup-aware classification without ambiguity', () => {
    const ratio = BigRational.from(7n, 4n);
    const subgroup235 = createPrimeBasis([2n, 3n, 5n]);

    expect(classifyJiIntervalInSubgroup(ratio, subgroup235)).toEqual({
      oddLimit: 7n,
      primeLimit: 7n,
      complexity: {
        supportSize: 2,
        maxAbsExponent: 2n,
        maxNumeratorExponent: 1n,
        maxDenominatorExponent: 2n,
      },
      inSubgroup: false,
    });
  });

  it('rejects non-positive intervals for classification paths', () => {
    const subgroup235 = createPrimeBasis([2n, 3n, 5n]);

    expect(() => primeLimitOfBigRational(BigRational.from(0n, 1n))).toThrow(
      InvariantViolationError,
    );
    expect(() => isInPrimeSubgroup(BigRational.from(-3n, 2n), subgroup235)).toThrow(
      InvariantViolationError,
    );
    expect(() => classifyJiInterval(BigRational.from(-1n, 1n))).toThrow(
      InvariantViolationError,
    );
  });

  it('rejects non-canonical subgroup basis inputs', () => {
    const nonCanonicalSubgroup = { primes: [5n, 2n, 3n] };
    expect(() =>
      isInPrimeSubgroup(BigRational.from(45n, 32n), nonCanonicalSubgroup),
    ).toThrow(InvariantViolationError);
  });
});
