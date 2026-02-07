import { describe, expect, it } from 'vitest';

import { abs, gcd } from '../src/core/bigint';
import { BigRational } from '../src/core/bigRational';
import { InvariantViolationError, NonExactOperationError } from '../src/core/errors';

const expectCanonical = (value: BigRational): void => {
  expect(value.den).toBeGreaterThan(0n);
  expect(gcd(abs(value.num), value.den)).toBe(1n);
};

describe('core/bigRational', () => {
  describe('construction normalization', () => {
    it('normalizes reducible values', () => {
      const ratio = BigRational.from(2n, 4n);
      expect(ratio.num).toBe(1n);
      expect(ratio.den).toBe(2n);
      expect(ratio.toFractionString()).toBe('1/2');
      expectCanonical(ratio);
    });

    it('normalizes sign to denominator-positive form', () => {
      expect(BigRational.from(-2n, 4n).toFractionString()).toBe('-1/2');
      expect(BigRational.from(2n, -4n).toFractionString()).toBe('-1/2');
      expect(BigRational.from(-2n, -4n).toFractionString()).toBe('1/2');
    });

    it('normalizes zero to 0/1', () => {
      const ratio = BigRational.from(0n, 5n);
      expect(ratio.num).toBe(0n);
      expect(ratio.den).toBe(1n);
      expect(ratio.toFractionString()).toBe('0/1');
      expectCanonical(ratio);
    });

    it('treats missing denominator as 1', () => {
      expect(BigRational.from(5n).toFractionString()).toBe('5/1');
    });

    it('throws on zero denominator', () => {
      expect(() => BigRational.from(1n, 0n)).toThrow(InvariantViolationError);
    });

    it('supports fromInt for bigint and safe-integer number', () => {
      expect(BigRational.fromInt(9n).toFractionString()).toBe('9/1');
      expect(BigRational.fromInt(9).toFractionString()).toBe('9/1');
    });

    it('throws on non-safe integer number input', () => {
      expect(() => BigRational.fromInt(1.5)).toThrow(NonExactOperationError);
      expect(() => BigRational.fromInt(Number.MAX_SAFE_INTEGER + 1)).toThrow(
        NonExactOperationError,
      );
    });
  });

  describe('arithmetic', () => {
    it('adds and subtracts with normalization', () => {
      const a = BigRational.from(1n, 6n);
      const b = BigRational.from(-1n, 3n);

      expect(a.add(b).toFractionString()).toBe('-1/6');
      expect(a.sub(b).toFractionString()).toBe('1/2');
      expectCanonical(a.add(b));
      expectCanonical(a.sub(b));
    });

    it('multiplies with cross-cancellation', () => {
      const a = BigRational.from(12n, 35n);
      const b = BigRational.from(14n, 9n);
      const result = a.mul(b);

      expect(result.toFractionString()).toBe('8/15');
      expectCanonical(result);
    });

    it('divides with normalization', () => {
      const a = BigRational.from(-2n, 3n);
      const b = BigRational.from(4n, 9n);
      const result = a.div(b);

      expect(result.toFractionString()).toBe('-3/2');
      expectCanonical(result);
    });

    it('throws on divide by zero', () => {
      const a = BigRational.from(1n, 2n);
      const zero = BigRational.from(0n, 7n);
      expect(() => a.div(zero)).toThrow(InvariantViolationError);
    });

    it('negates and absolutes values', () => {
      const value = BigRational.from(-5n, 7n);
      expect(value.neg().toFractionString()).toBe('5/7');
      expect(value.abs().toFractionString()).toBe('5/7');
      expect(BigRational.from(5n, 7n).abs().toFractionString()).toBe('5/7');
    });

    it('inverts non-zero and throws on zero inversion', () => {
      expect(BigRational.from(3n, -4n).inv().toFractionString()).toBe('-4/3');
      expect(() => BigRational.from(0n, 1n).inv()).toThrow(InvariantViolationError);
    });
  });

  describe('comparison', () => {
    it('eq and cmp agree on equal values', () => {
      const reduced = BigRational.from(1n, 2n);
      const unreduced = BigRational.from(2n, 4n);

      expect(reduced.eq(unreduced)).toBe(true);
      expect(reduced.cmp(unreduced)).toBe(0);
    });

    it('orders positive and negative fractions', () => {
      const oneThird = BigRational.from(1n, 3n);
      const oneHalf = BigRational.from(1n, 2n);
      const twoThirds = BigRational.from(2n, 3n);
      const negHalf = BigRational.from(-1n, 2n);

      expect(oneThird.cmp(oneHalf)).toBe(-1);
      expect(oneHalf.cmp(twoThirds)).toBe(-1);
      expect(twoThirds.cmp(oneHalf)).toBe(1);
      expect(negHalf.cmp(oneThird)).toBe(-1);
      expect(oneThird.cmp(negHalf)).toBe(1);
    });
  });

  describe('canonical invariants preserved by operations', () => {
    it('keeps canonical form after each operation', () => {
      const a = BigRational.from(-12n, 18n);
      const b = BigRational.from(20n, -28n);

      const results = [
        a.add(b),
        a.sub(b),
        a.mul(b),
        a.div(BigRational.from(3n, 7n)),
        a.neg(),
        b.abs(),
        a.inv(),
      ];

      for (const result of results) {
        expectCanonical(result);
      }
    });
  });
});
