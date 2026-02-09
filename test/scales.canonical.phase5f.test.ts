import { describe, expect, it } from 'vitest';

import { BigRational } from '../src/core/bigRational';
import { intervalExprStructuralKey } from '../src/core/equality';
import { makeRationalExpr } from '../src/core/types';
import { buildScaleFromGenerator } from '../src/scales/build/fromGenerator';
import { buildScaleFromIntervals } from '../src/scales/build/fromIntervals';

describe('scales canonical regression phase 5F', () => {
  it('matches canonical outputs between generator and explicit-interval construction', () => {
    const period = makeRationalExpr(BigRational.from(2n, 1n));

    const fromGenerator = buildScaleFromGenerator({
      generator: makeRationalExpr(BigRational.from(3n, 2n)),
      period,
      count: 5n,
      order: 'structural',
    });

    const fromIntervals = buildScaleFromIntervals({
      period,
      intervals: [
        makeRationalExpr(BigRational.from(1n, 1n)),
        makeRationalExpr(BigRational.from(3n, 2n)),
        makeRationalExpr(BigRational.from(9n, 4n)),
        makeRationalExpr(BigRational.from(27n, 8n)),
        makeRationalExpr(BigRational.from(81n, 16n)),
      ],
      includeUnison: false,
      order: 'structural',
    });

    expect(fromGenerator.members.map(intervalExprStructuralKey)).toEqual(
      fromIntervals.members.map(intervalExprStructuralKey),
    );
  });

  it('is stable across repeated builds and interval input permutations', () => {
    const period = makeRationalExpr(BigRational.from(2n, 1n));
    const intervals = [
      makeRationalExpr(BigRational.from(3n, 2n)),
      makeRationalExpr(BigRational.from(9n, 4n)),
      makeRationalExpr(BigRational.from(27n, 8n)),
      makeRationalExpr(BigRational.from(81n, 16n)),
    ];

    const first = buildScaleFromIntervals({
      period,
      intervals,
      order: 'structural',
    });
    const second = buildScaleFromIntervals({
      period,
      intervals: [...intervals].reverse(),
      order: 'structural',
    });

    expect(first.members.map(intervalExprStructuralKey)).toEqual(
      second.members.map(intervalExprStructuralKey),
    );
  });
});
