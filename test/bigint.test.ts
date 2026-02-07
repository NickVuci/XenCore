import { describe, expect, it } from 'vitest';

import { abs, gcd, isEven, lcm, normalizeSign, sign } from '../src/core/bigint';

describe('core/bigint', () => {
  describe('abs', () => {
    it('handles zero, positive, and negative values', () => {
      expect(abs(0n)).toBe(0n);
      expect(abs(42n)).toBe(42n);
      expect(abs(-42n)).toBe(42n);
    });
  });

  describe('sign', () => {
    it('returns 0 for zero', () => {
      expect(sign(0n)).toBe(0);
    });

    it('returns 1 for positive values', () => {
      expect(sign(1n)).toBe(1);
      expect(sign(999n)).toBe(1);
    });

    it('returns -1 for negative values', () => {
      expect(sign(-1n)).toBe(-1);
      expect(sign(-999n)).toBe(-1);
    });
  });

  describe('gcd', () => {
    it('is symmetric', () => {
      expect(gcd(54n, 24n)).toBe(gcd(24n, 54n));
    });

    it('returns abs(a) when b is zero', () => {
      expect(gcd(15n, 0n)).toBe(abs(15n));
      expect(gcd(-15n, 0n)).toBe(abs(-15n));
    });

    it('returns abs(b) when a is zero', () => {
      expect(gcd(0n, 27n)).toBe(abs(27n));
      expect(gcd(0n, -27n)).toBe(abs(-27n));
    });

    it('returns 0 for gcd(0, 0)', () => {
      expect(gcd(0n, 0n)).toBe(0n);
    });

    it('matches gcd(abs(a), abs(b)) for negative inputs', () => {
      const a = -48n;
      const b = 18n;
      expect(gcd(a, b)).toBe(gcd(abs(a), abs(b)));
      expect(gcd(-48n, -18n)).toBe(gcd(48n, 18n));
    });
  });

  describe('lcm', () => {
    it('returns zero when either operand is zero', () => {
      expect(lcm(10n, 0n)).toBe(0n);
      expect(lcm(0n, 10n)).toBe(0n);
    });

    it('is always non-negative, including with negatives', () => {
      expect(lcm(4n, 6n)).toBeGreaterThanOrEqual(0n);
      expect(lcm(-4n, 6n)).toBeGreaterThanOrEqual(0n);
      expect(lcm(4n, -6n)).toBeGreaterThanOrEqual(0n);
      expect(lcm(-4n, -6n)).toBeGreaterThanOrEqual(0n);
    });

    it('satisfies lcm(a,b) * gcd(a,b) == abs(a*b) for nonzero values', () => {
      const pairs: Array<[bigint, bigint]> = [
        [4n, 6n],
        [21n, 6n],
        [-21n, 6n],
        [21n, -6n],
        [-21n, -6n],
        [13n, 17n],
      ];

      for (const [a, b] of pairs) {
        expect(a).not.toBe(0n);
        expect(b).not.toBe(0n);
        expect(lcm(a, b) * gcd(a, b)).toBe(abs(a * b));
      }
    });
  });

  describe('isEven', () => {
    it('detects even and odd values for positives and negatives', () => {
      expect(isEven(0n)).toBe(true);
      expect(isEven(2n)).toBe(true);
      expect(isEven(3n)).toBe(false);
      expect(isEven(-2n)).toBe(true);
      expect(isEven(-3n)).toBe(false);
    });
  });

  describe('normalizeSign', () => {
    it('moves negative denominator sign to numerator', () => {
      expect(normalizeSign(3n, -5n)).toEqual({ num: -3n, den: 5n });
      expect(normalizeSign(-3n, -5n)).toEqual({ num: 3n, den: 5n });
    });

    it('leaves non-negative denominators unchanged, including zero', () => {
      expect(normalizeSign(3n, 5n)).toEqual({ num: 3n, den: 5n });
      expect(normalizeSign(3n, 0n)).toEqual({ num: 3n, den: 0n });
    });
  });
});
