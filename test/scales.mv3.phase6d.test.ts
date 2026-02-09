import { describe, expect, it } from 'vitest';

import { BigRational } from '../src/core/bigRational';
import { makeRationalExpr } from '../src/core/types';
import { buildScaleFromGenerator } from '../src/scales/build/fromGenerator';
import { buildScaleFromIntervals } from '../src/scales/build/fromIntervals';
import { analyzeMv3, isMv3 } from '../src/scales/analyze/mv3';

describe('scales/analyze/mv3 phase 6D', () => {
  it('detects MV3 and labels classes in descending step-size order', () => {
    const scale = buildScaleFromIntervals({
      period: makeRationalExpr(BigRational.from(2n, 1n)),
      intervals: [
        makeRationalExpr(BigRational.from(9n, 8n)),
        makeRationalExpr(BigRational.from(5n, 4n)),
      ],
      order: 'numeric',
    });

    const analysis = analyzeMv3(scale);

    expect(isMv3(scale)).toBe(true);
    expect(analysis.distinctStepClassCount).toBe(3);
    expect(analysis.classes.map((entry) => entry.label)).toEqual(['L', 'm', 's']);
    expect(analysis.classes.map((entry) => entry.size.toFractionString())).toEqual([
      '8/5',
      '9/8',
      '10/9',
    ]);
    expect(analysis.classes.map((entry) => entry.count)).toEqual([1n, 1n, 1n]);
  });

  it('rejects non-MV3 scales with two step classes', () => {
    const scale = buildScaleFromGenerator({
      generator: makeRationalExpr(BigRational.from(3n, 2n)),
      period: makeRationalExpr(BigRational.from(2n, 1n)),
      count: 7n,
      order: 'numeric',
    });

    const analysis = analyzeMv3(scale);

    expect(analysis.isMv3).toBe(false);
    expect(analysis.distinctStepClassCount).toBe(2);
    expect(analysis.classes).toEqual([]);
  });

  it('rejects non-MV3 scales with four or more step classes', () => {
    const scale = buildScaleFromIntervals({
      period: makeRationalExpr(BigRational.from(2n, 1n)),
      intervals: [
        makeRationalExpr(BigRational.from(16n, 15n)),
        makeRationalExpr(BigRational.from(9n, 8n)),
        makeRationalExpr(BigRational.from(6n, 5n)),
        makeRationalExpr(BigRational.from(3n, 2n)),
      ],
      order: 'numeric',
    });

    const analysis = analyzeMv3(scale);

    expect(analysis.isMv3).toBe(false);
    expect(analysis.distinctStepClassCount).toBe(4);
    expect(analysis.classes).toEqual([]);
  });
});
