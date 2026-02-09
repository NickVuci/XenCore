import { describe, expect, it } from 'vitest';

import { BigRational } from '../src/core/bigRational';
import { NonExactOperationError } from '../src/core/errors';
import { makeEdStepExpr, makeRationalExpr } from '../src/core/types';
import { buildScaleFromIntervals } from '../src/scales/build/fromIntervals';
import {
  buildExactScaleStepPattern,
  countStepSizes,
} from '../src/scales/pattern/stepPattern';

describe('scales/pattern/stepPattern phase 6A', () => {
  it('normalizes members into canonical numeric order independent of input permutation', () => {
    const period = makeRationalExpr(BigRational.from(2n, 1n));
    const forward = buildScaleFromIntervals({
      period,
      intervals: [
        makeRationalExpr(BigRational.from(9n, 8n)),
        makeRationalExpr(BigRational.from(3n, 2n)),
        makeRationalExpr(BigRational.from(27n, 16n)),
      ],
      order: 'structural',
    });
    const reversed = buildScaleFromIntervals({
      period,
      intervals: [
        makeRationalExpr(BigRational.from(27n, 16n)),
        makeRationalExpr(BigRational.from(3n, 2n)),
        makeRationalExpr(BigRational.from(9n, 8n)),
      ],
      order: 'structural',
    });

    const firstPattern = buildExactScaleStepPattern(forward);
    const secondPattern = buildExactScaleStepPattern(reversed);

    expect(
      firstPattern.membersAscending.map((member) => member.toFractionString()),
    ).toEqual(secondPattern.membersAscending.map((member) => member.toFractionString()));
  });

  it('computes cyclic steps and deterministic step-class counts', () => {
    const scale = buildScaleFromIntervals({
      period: makeRationalExpr(BigRational.from(2n, 1n)),
      intervals: [
        makeRationalExpr(BigRational.from(9n, 8n)),
        makeRationalExpr(BigRational.from(5n, 4n)),
      ],
      order: 'numeric',
    });

    const pattern = buildExactScaleStepPattern(scale);
    const counts = countStepSizes(pattern);

    expect(pattern.cyclicSteps.map((step) => step.size.toFractionString())).toEqual([
      '9/8',
      '10/9',
      '8/5',
    ]);
    expect(
      pattern.distinctStepSizesDesc.map((stepSize) => stepSize.toFractionString()),
    ).toEqual(['8/5', '9/8', '10/9']);
    expect([...counts.entries()]).toEqual([
      ['8/5', 1n],
      ['9/8', 1n],
      ['10/9', 1n],
    ]);
  });

  it('rejects non-exact scale members', () => {
    const period = makeRationalExpr(BigRational.from(2n, 1n));
    const base = buildScaleFromIntervals({
      period,
      intervals: [makeRationalExpr(BigRational.from(3n, 2n))],
      order: 'numeric',
    });

    expect(() =>
      buildExactScaleStepPattern({
        periodClass: base.periodClass,
        members: [
          makeRationalExpr(BigRational.from(1n, 1n)),
          makeEdStepExpr(1n, 12n, BigRational.from(2n, 1n)),
        ],
      }),
    ).toThrow(NonExactOperationError);
  });
});
