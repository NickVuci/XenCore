import { describe, expect, it } from 'vitest';

import { BigRational } from '../src/core/bigRational';
import { InvariantViolationError } from '../src/core/errors';
import { oddLimitOfBigRational } from '../src/ji/classify';

describe('ji/oddLimitOfBigRational', () => {
  it('returns 7 for 12/7', () => {
    expect(oddLimitOfBigRational(BigRational.from(12n, 7n))).toBe(7n);
  });

  it('returns 3 for 3/8', () => {
    expect(oddLimitOfBigRational(BigRational.from(3n, 8n))).toBe(3n);
  });

  it('returns 9 for 16/9', () => {
    expect(oddLimitOfBigRational(BigRational.from(16n, 9n))).toBe(9n);
  });

  it('throws for negative interval -12/7', () => {
    expect(() => oddLimitOfBigRational(BigRational.from(-12n, 7n))).toThrow(
      InvariantViolationError,
    );
  });

  it('returns 1 for 1/1', () => {
    expect(oddLimitOfBigRational(BigRational.from(1n, 1n))).toBe(1n);
  });

  it('throws for 0/1', () => {
    expect(() => oddLimitOfBigRational(BigRational.from(0n, 1n))).toThrow(
      InvariantViolationError,
    );
  });
});
