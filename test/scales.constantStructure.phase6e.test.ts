import { describe, expect, it } from 'vitest';

import { BigRational } from '../src/core/bigRational';
import { makeRationalExpr } from '../src/core/types';
import { analyzeConstantStructure, isConstantStructure } from '../src/scales/analyze/constantStructure';
import { buildScaleFromGenerator } from '../src/scales/build/fromGenerator';
import { buildScaleFromIntervals } from '../src/scales/build/fromIntervals';

describe('scales/analyze/constantStructure phase 6E', () => {
  it('detects constant structure when every generic interval has one specific size', () => {
    const scale = buildScaleFromIntervals({
      period: makeRationalExpr(BigRational.from(9n, 4n)),
      intervals: [makeRationalExpr(BigRational.from(3n, 2n))],
      order: 'numeric',
    });

    const analysis = analyzeConstantStructure(scale);

    expect(isConstantStructure(scale)).toBe(true);
    expect(analysis.cardinality).toBe(2n);
    expect(analysis.byDistance).toHaveLength(1);
    expect(analysis.byDistance[0]?.genericDistance).toBe(1n);
    expect(analysis.byDistance[0]?.distinctSpecificIntervalCount).toBe(1);
    expect(
      analysis.byDistance[0]?.specificIntervalsAsc.map((interval) => interval.toFractionString()),
    ).toEqual(['3/2']);
  });

  it('detects non-constant structure when at least one generic interval has multiple sizes', () => {
    const scale = buildScaleFromGenerator({
      generator: makeRationalExpr(BigRational.from(3n, 2n)),
      period: makeRationalExpr(BigRational.from(2n, 1n)),
      count: 7n,
      order: 'numeric',
    });

    const analysis = analyzeConstantStructure(scale);

    expect(analysis.isConstantStructure).toBe(false);
    expect(analysis.byDistance.some((entry) => entry.distinctSpecificIntervalCount > 1)).toBe(
      true,
    );
  });
});
