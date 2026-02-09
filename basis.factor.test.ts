import { describe, expect, it } from 'vitest';

import { factorInteger } from './src/basis/factor';
import { InvariantViolationError } from './src/core/errors';

function powBigInt(base: bigint, exponent: bigint): bigint {
  let result = 1n;
  for (let i = 0n; i < exponent; i += 1n) {
    result *= base;
  }
  return result;
}

function multiplyFactors(
  factors: readonly { prime: bigint; exponent: bigint }[],
): bigint {
  return factors.reduce(
    (acc, factor) => acc * powBigInt(factor.prime, factor.exponent),
    1n,
  );
}

describe('basis/factor', () => {
  it('rejects non-positive domain inputs', () => {
    expect(() => factorInteger(0n)).toThrow(InvariantViolationError);
    expect(() => factorInteger(-10n)).toThrow(InvariantViolationError);
  });

  it('handles canonical factorizations', () => {
    expect(factorInteger(1n)).toEqual({
      input: 1n,
      factors: [],
    });

    expect(factorInteger(2n)).toEqual({
      input: 2n,
      factors: [{ prime: 2n, exponent: 1n }],
    });

    expect(factorInteger(12n)).toEqual({
      input: 12n,
      factors: [
        { prime: 2n, exponent: 2n },
        { prime: 3n, exponent: 1n },
      ],
    });

    expect(factorInteger(2n ** 20n)).toEqual({
      input: 2n ** 20n,
      factors: [{ prime: 2n, exponent: 20n }],
    });

    const mixed = 2n ** 6n * 3n ** 4n * 5n ** 2n;
    expect(factorInteger(mixed)).toEqual({
      input: mixed,
      factors: [
        { prime: 2n, exponent: 6n },
        { prime: 3n, exponent: 4n },
        { prime: 5n, exponent: 2n },
      ],
    });
  });

  it('produces ascending unique factors with positive exponents', () => {
    const n = 2n ** 10n * 3n ** 7n * 11n ** 2n;
    const result = factorInteger(n);

    expect(multiplyFactors(result.factors)).toBe(n);

    for (let i = 0; i < result.factors.length; i += 1) {
      expect(result.factors[i].exponent > 0n).toBe(true);
      if (i > 0) {
        expect(result.factors[i - 1].prime < result.factors[i].prime).toBe(true);
      }
    }
  });
});
