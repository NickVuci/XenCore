import { describe, expect, it } from 'vitest';

import { BigRational } from '../src/core/bigRational';
import { intervalExprStructuralKey } from '../src/core/equality';
import { InvariantViolationError, NonExactOperationError } from '../src/core/errors';
import {
  makeEdStepExpr,
  makeMulExpr,
  makeRationalExpr,
} from '../src/core/types';
import { evaluateIntervalExprExactly } from '../src/convert/exact/predicates';
import { buildScaleFromIntervals } from '../src/scales/build/fromIntervals';

describe('scales/build/fromIntervals phase 5E', () => {
  it('reduces intervals under period logic and deduplicates representatives', () => {
    const period = makeRationalExpr(BigRational.from(2n, 1n));
    const scale = buildScaleFromIntervals({
      period,
      intervals: [
        makeRationalExpr(BigRational.from(3n, 2n)),
        makeRationalExpr(BigRational.from(3n, 1n)),
        makeMulExpr([
          makeRationalExpr(BigRational.from(3n, 1n)),
          makeRationalExpr(BigRational.from(3n, 4n)),
        ]),
      ],
      order: 'numeric',
    });

    expect(
      scale.members.map((member) => evaluateIntervalExprExactly(member).toFractionString()),
    ).toEqual(['1/1', '9/8', '3/2']);
  });

  it('keeps canonical structural order stable across input permutations', () => {
    const period = makeRationalExpr(BigRational.from(2n, 1n));
    const intervals = [
      makeRationalExpr(BigRational.from(9n, 8n)),
      makeRationalExpr(BigRational.from(3n, 2n)),
      makeRationalExpr(BigRational.from(27n, 16n)),
    ];

    const original = buildScaleFromIntervals({
      period,
      intervals,
      includeUnison: false,
      order: 'structural',
    });
    const reversed = buildScaleFromIntervals({
      period,
      intervals: [...intervals].reverse(),
      includeUnison: false,
      order: 'structural',
    });

    expect(original.members.map(intervalExprStructuralKey)).toEqual(
      reversed.members.map(intervalExprStructuralKey),
    );
  });

  it('rejects non-exact and empty-result configurations', () => {
    expect(() =>
      buildScaleFromIntervals({
        period: makeRationalExpr(BigRational.from(2n, 1n)),
        intervals: [
          makeEdStepExpr(1n, 12n, BigRational.from(2n, 1n)),
        ],
      }),
    ).toThrow(NonExactOperationError);

    expect(() =>
      buildScaleFromIntervals({
        period: makeRationalExpr(BigRational.from(2n, 1n)),
        intervals: [],
        includeUnison: false,
      }),
    ).toThrow(InvariantViolationError);
  });
});
