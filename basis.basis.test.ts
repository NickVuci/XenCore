import { describe, expect, it } from 'vitest';

import {
  createPrimeBasis,
  extendPrimeBasis,
  hasPrimeInBasis,
  indexOfPrimeInBasis,
} from './src/basis/basis';
import { InvariantViolationError } from './src/core/errors';

describe('basis/basis phase 2B', () => {
  it('accepts strictly ascending unique prime bases', () => {
    const basis = createPrimeBasis([2n, 3n, 5n, 7n]);
    expect(basis.primes).toEqual([2n, 3n, 5n, 7n]);
  });

  it('rejects non-canonical bases', () => {
    expect(() => createPrimeBasis([3n, 2n, 5n])).toThrow(InvariantViolationError);
    expect(() => createPrimeBasis([2n, 3n, 3n])).toThrow(InvariantViolationError);
    expect(() => createPrimeBasis([2n, 4n, 5n])).toThrow(InvariantViolationError);
  });

  it('provides deterministic lookup helpers', () => {
    const basis = createPrimeBasis([2n, 3n, 5n, 7n]);

    expect(hasPrimeInBasis(basis, 5n)).toBe(true);
    expect(hasPrimeInBasis(basis, 11n)).toBe(false);
    expect(indexOfPrimeInBasis(basis, 2n)).toBe(0);
    expect(indexOfPrimeInBasis(basis, 7n)).toBe(3);
    expect(indexOfPrimeInBasis(basis, 11n)).toBe(-1);
  });

  it('extends basis explicitly with deterministic ordering', () => {
    const basis = createPrimeBasis([2n, 3n, 5n]);
    const extended = extendPrimeBasis(basis, [11n, 7n, 11n]);

    expect(extended.primes).toEqual([2n, 3n, 5n, 7n, 11n]);
    expect(basis.primes).toEqual([2n, 3n, 5n]);
  });
});
