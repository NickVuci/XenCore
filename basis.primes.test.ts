import { describe, expect, it } from 'vitest';

import {
  isPrimeBigInt,
  nextPrimeAfter,
  primesUpTo,
} from './src/basis/primes';

describe('basis/primes', () => {
  it('isPrimeBigInt rejects values below 2', () => {
    expect(isPrimeBigInt(-7n)).toBe(false);
    expect(isPrimeBigInt(-1n)).toBe(false);
    expect(isPrimeBigInt(0n)).toBe(false);
    expect(isPrimeBigInt(1n)).toBe(false);
  });

  it('isPrimeBigInt recognizes primes and composites', () => {
    expect(isPrimeBigInt(2n)).toBe(true);
    expect(isPrimeBigInt(3n)).toBe(true);
    expect(isPrimeBigInt(5n)).toBe(true);
    expect(isPrimeBigInt(97n)).toBe(true);

    expect(isPrimeBigInt(9n)).toBe(false);
    expect(isPrimeBigInt(21n)).toBe(false);
    expect(isPrimeBigInt(221n)).toBe(false);
  });

  it('primesUpTo returns ascending canonical primes', () => {
    expect(primesUpTo(-10n)).toEqual([]);
    expect(primesUpTo(1n)).toEqual([]);
    expect(primesUpTo(2n)).toEqual([2n]);
    expect(primesUpTo(30n)).toEqual([2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n]);

    const generated = primesUpTo(100n);
    for (let i = 1; i < generated.length; i += 1) {
      expect(generated[i - 1] < generated[i]).toBe(true);
      expect(isPrimeBigInt(generated[i])).toBe(true);
    }
  });

  it('nextPrimeAfter finds next deterministic prime', () => {
    expect(nextPrimeAfter(-10n)).toBe(2n);
    expect(nextPrimeAfter(2n)).toBe(3n);
    expect(nextPrimeAfter(3n)).toBe(5n);
    expect(nextPrimeAfter(100n)).toBe(101n);
  });
});
