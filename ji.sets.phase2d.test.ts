import { describe, expect, it } from 'vitest';

import { BigRational } from './src/core/bigRational';
import { InvariantViolationError } from './src/core/errors';
import { canonicalizeJiIntervalSet } from './src/ji/sets';

describe('ji/sets phase 2D canonicalization', () => {
  it('deduplicates structurally equivalent intervals deterministically', () => {
    const raw = [
      BigRational.from(1n, 2n),
      BigRational.from(2n, 4n),
      BigRational.from(3n, 2n),
      BigRational.from(6n, 4n),
    ];

    const canonical = canonicalizeJiIntervalSet(raw);
    expect(canonical.map((x) => x.toFractionString())).toEqual(['1/2', '3/2']);
  });

  it('supports explicit numeric ordering mode distinct from structural default', () => {
    const raw = [
      BigRational.from(3n, 2n),
      BigRational.from(1n, 2n),
      BigRational.from(5n, 4n),
    ];

    const structural = canonicalizeJiIntervalSet(raw, 'structural');
    const numeric = canonicalizeJiIntervalSet(raw, 'numeric');

    expect(structural.map((x) => x.toFractionString())).toEqual(['1/2', '3/2', '5/4']);
    expect(numeric.map((x) => x.toFractionString())).toEqual(['1/2', '5/4', '3/2']);
  });

  it('rejects non-positive intervals for exact ji sets', () => {
    expect(() =>
      canonicalizeJiIntervalSet([BigRational.from(-1n, 2n)]),
    ).toThrow(InvariantViolationError);
  });
});
