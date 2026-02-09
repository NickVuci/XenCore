import { describe, expect, it } from 'vitest';

import { oddLimitOfBigRational } from './src/ji/classify';
import { BigRational } from './src/core/bigRational';
import { InvariantViolationError } from './src/core/errors';

describe('ji/classify phase 2A domain policy', () => {
  it('rejects zero and negative intervals for odd-limit', () => {
    expect(() => oddLimitOfBigRational(BigRational.from(0n, 1n))).toThrow(
      InvariantViolationError,
    );
    expect(() => oddLimitOfBigRational(BigRational.from(-3n, 2n))).toThrow(
      InvariantViolationError,
    );
  });

  it('keeps positive odd-limit behavior unchanged', () => {
    expect(oddLimitOfBigRational(BigRational.from(3n, 2n))).toBe(3n);
    expect(oddLimitOfBigRational(BigRational.from(9n, 8n))).toBe(9n);
  });
});
