import { describe, expect, it } from 'vitest';

import { createPrimeBasis } from './src/basis/basis';
import { InvariantViolationError } from './src/core/errors';
import { generateJiIntervals } from './src/ji/generate';

describe('ji/generate phase 2D', () => {
  it('applies inclusive num/den bounds after canonical reduction', () => {
    const generated = generateJiIntervals({
      searchMaxNumerator: 2n,
      searchMaxDenominator: 4n,
      maxNumerator: 1n,
      maxDenominator: 2n,
    });

    expect(generated.map((x) => x.toFractionString())).toEqual(['1/1', '1/2']);
  });

  it('applies inclusive odd-limit and prime-limit bounds', () => {
    const included = generateJiIntervals({
      searchMaxNumerator: 7n,
      searchMaxDenominator: 4n,
      maxOddLimit: 7n,
      maxPrimeLimit: 7n,
    });
    const excluded = generateJiIntervals({
      searchMaxNumerator: 7n,
      searchMaxDenominator: 4n,
      maxOddLimit: 7n,
      maxPrimeLimit: 5n,
    });

    expect(included.some((x) => x.toFractionString() === '7/4')).toBe(true);
    expect(excluded.some((x) => x.toFractionString() === '7/4')).toBe(false);
  });

  it('enforces strict subgroup filtering', () => {
    const subgroup235 = createPrimeBasis([2n, 3n, 5n]);
    const generated = generateJiIntervals({
      searchMaxNumerator: 7n,
      searchMaxDenominator: 4n,
      subgroup: subgroup235,
    });

    expect(generated.some((x) => x.toFractionString() === '5/4')).toBe(true);
    expect(generated.some((x) => x.toFractionString() === '7/4')).toBe(false);
  });

  it('defaults to structural order and supports explicit numeric order', () => {
    const structural = generateJiIntervals({
      searchMaxNumerator: 3n,
      searchMaxDenominator: 2n,
      order: 'structural',
    });
    const numeric = generateJiIntervals({
      searchMaxNumerator: 3n,
      searchMaxDenominator: 2n,
      order: 'numeric',
    });

    expect(structural.map((x) => x.toFractionString())).toEqual([
      '1/1',
      '1/2',
      '2/1',
      '3/1',
      '3/2',
    ]);
    expect(numeric.map((x) => x.toFractionString())).toEqual([
      '1/2',
      '1/1',
      '3/2',
      '2/1',
      '3/1',
    ]);
  });

  it('rejects invalid generation bounds', () => {
    expect(() =>
      generateJiIntervals({
        searchMaxNumerator: 0n,
        searchMaxDenominator: 2n,
      }),
    ).toThrow(InvariantViolationError);
  });
});
