import { describe, expect, it } from 'vitest';

import { BigRational } from '../src/core/bigRational';
import { makeRationalExpr } from '../src/core/types';
import { buildScaleFromGenerator } from '../src/scales/build/fromGenerator';
import { buildScaleFromIntervals } from '../src/scales/build/fromIntervals';
import { analyzeMv2, isMv2 } from '../src/scales/analyze/mv2';

describe('scales/analyze/mv2 phase 6C', () => {
  it('detects MV2/MOS and emits canonical notation', () => {
    const scale = buildScaleFromGenerator({
      generator: makeRationalExpr(BigRational.from(3n, 2n)),
      period: makeRationalExpr(BigRational.from(2n, 1n)),
      count: 7n,
      order: 'numeric',
    });

    const analysis = analyzeMv2(scale);

    expect(isMv2(scale)).toBe(true);
    expect(analysis.isMos).toBe(true);
    expect(analysis.distinctStepClassCount).toBe(2);
    expect(analysis.notation).toBe('5L 2s');
    expect(analysis.largeCount).toBe(5n);
    expect(analysis.smallCount).toBe(2n);
  });

  it('returns non-MV2 for scales with three or more step classes', () => {
    const scale = buildScaleFromIntervals({
      period: makeRationalExpr(BigRational.from(2n, 1n)),
      intervals: [
        makeRationalExpr(BigRational.from(9n, 8n)),
        makeRationalExpr(BigRational.from(5n, 4n)),
      ],
      order: 'numeric',
    });

    const analysis = analyzeMv2(scale);

    expect(analysis.isMv2).toBe(false);
    expect(analysis.notation).toBeNull();
    expect(analysis.distinctStepClassCount).toBe(3);
    expect(analysis.largeStep).toBeNull();
    expect(analysis.smallStep).toBeNull();
  });

  it('handles degenerate equal-step MV2 as nL 0s', () => {
    const scale = buildScaleFromIntervals({
      period: makeRationalExpr(BigRational.from(9n, 4n)),
      intervals: [makeRationalExpr(BigRational.from(3n, 2n))],
      order: 'numeric',
    });

    const analysis = analyzeMv2(scale);

    expect(analysis.isMv2).toBe(true);
    expect(analysis.isDegenerateEqualStep).toBe(true);
    expect(analysis.notation).toBe('2L 0s');
    expect(analysis.largeCount).toBe(2n);
    expect(analysis.smallCount).toBe(0n);
    expect(analysis.smallStep).toBeNull();
  });
});
