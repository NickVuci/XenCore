import { describe, expect, it } from 'vitest';

import { createPrimeBasis } from './src/basis/basis';
import { BigRational } from './src/core/bigRational';
import { InvariantViolationError } from './src/core/errors';
import {
  fromMonzoInBasis,
  toMonzoAutoBasis,
  toMonzoInBasis,
  toMonzoWithExtendedBasis,
} from './src/convert/exact/rational';
import {
  createMonzo,
  fromSparseMonzo,
  toSparseMonzo,
} from './src/ji/types';

describe('convert/exact/rational phase 2B', () => {
  it('rejects out-of-basis primes in strict conversion', () => {
    const basis = createPrimeBasis([2n, 3n, 5n]);
    const ratio = BigRational.from(7n, 4n);

    expect(() => toMonzoInBasis(ratio, basis)).toThrow(InvariantViolationError);
  });

  it('converts to dense monzo in sufficient basis deterministically', () => {
    const basis = createPrimeBasis([2n, 3n, 5n, 7n]);
    const ratio = BigRational.from(7n, 4n);

    const monzo = toMonzoInBasis(ratio, basis);
    expect(monzo.basis.primes).toEqual([2n, 3n, 5n, 7n]);
    expect(monzo.exponents).toEqual([-2n, 0n, 0n, 1n]);
  });

  it('supports explicit basis extension API', () => {
    const basis = createPrimeBasis([2n, 3n, 5n]);
    const ratio = BigRational.from(7n, 4n);

    const result = toMonzoWithExtendedBasis(ratio, basis);
    expect(result.basis.primes).toEqual([2n, 3n, 5n, 7n]);
    expect(result.monzo.exponents).toEqual([-2n, 0n, 0n, 1n]);
    expect(basis.primes).toEqual([2n, 3n, 5n]);
  });

  it('supports deterministic auto-basis conversion', () => {
    const ratio = BigRational.from(45n, 28n);
    const result = toMonzoAutoBasis(ratio);

    expect(result.basis.primes).toEqual([2n, 3n, 5n, 7n]);
    expect(result.monzo.exponents).toEqual([-2n, 2n, 1n, -1n]);
  });

  it('round-trips exactly between rational and monzo', () => {
    const basis = createPrimeBasis([2n, 3n, 5n, 7n]);
    const ratio = BigRational.from(315n, 64n);

    const monzo = toMonzoInBasis(ratio, basis);
    const back = fromMonzoInBasis(monzo);
    expect(back.eq(ratio)).toBe(true);
  });

  it('rejects non-positive ratios for monzo conversion', () => {
    const basis = createPrimeBasis([2n, 3n, 5n]);
    expect(() => toMonzoInBasis(BigRational.from(0n, 1n), basis)).toThrow(
      InvariantViolationError,
    );
    expect(() => toMonzoInBasis(BigRational.from(-3n, 2n), basis)).toThrow(
      InvariantViolationError,
    );
  });

  it('round-trips sparse monzo adapters through canonical dense form', () => {
    const basis = createPrimeBasis([2n, 3n, 5n, 7n]);
    const dense = createMonzo(basis, [-2n, 0n, 0n, 1n]);
    const sparse = toSparseMonzo(dense);
    expect(sparse).toEqual([
      { prime: 2n, exponent: -2n },
      { prime: 7n, exponent: 1n },
    ]);

    const back = fromSparseMonzo(basis, sparse);
    expect(back.exponents).toEqual(dense.exponents);
    expect(back.basis.primes).toEqual(dense.basis.primes);
  });
});
