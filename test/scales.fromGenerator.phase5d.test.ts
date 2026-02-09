import { describe, expect, it } from 'vitest';

import { BigRational } from '../src/core/bigRational';
import { intervalExprStructuralKey } from '../src/core/equality';
import { InvariantViolationError } from '../src/core/errors';
import { makeRationalExpr } from '../src/core/types';
import { evaluateIntervalExprExactly } from '../src/convert/exact/predicates';
import { buildGeneratorStack } from '../src/generators/stack';
import { buildScaleFromGenerator } from '../src/scales/build/fromGenerator';

describe('scales/build/fromGenerator phase 5D', () => {
  it('orchestrates generator stack construction into a symbolic scale', () => {
    const scale = buildScaleFromGenerator({
      generator: makeRationalExpr(BigRational.from(3n, 2n)),
      period: makeRationalExpr(BigRational.from(2n, 1n)),
      count: 5n,
    });

    const stack = buildGeneratorStack({
      generator: makeRationalExpr(BigRational.from(3n, 2n)),
      period: makeRationalExpr(BigRational.from(2n, 1n)),
      count: 5n,
    });

    expect(scale.members.map(intervalExprStructuralKey)).toEqual(
      stack.members.map(intervalExprStructuralKey),
    );
    expect(intervalExprStructuralKey(scale.periodClass.period)).toBe(
      intervalExprStructuralKey(stack.periodClass.period),
    );
  });

  it('supports explicit numeric ordering and deterministic replay', () => {
    const first = buildScaleFromGenerator({
      generator: makeRationalExpr(BigRational.from(3n, 2n)),
      period: makeRationalExpr(BigRational.from(2n, 1n)),
      count: 5n,
      order: 'numeric',
    });
    const second = buildScaleFromGenerator({
      generator: makeRationalExpr(BigRational.from(3n, 2n)),
      period: makeRationalExpr(BigRational.from(2n, 1n)),
      count: 5n,
      order: 'numeric',
    });

    expect(first.members.map(intervalExprStructuralKey)).toEqual(
      second.members.map(intervalExprStructuralKey),
    );
    expect(
      first.members.map((member) => evaluateIntervalExprExactly(member).toFractionString()),
    ).toEqual(['1/1', '9/8', '81/64', '3/2', '27/16']);
  });

  it('rejects invalid generator input contracts', () => {
    expect(() =>
      buildScaleFromGenerator({
        generator: makeRationalExpr(BigRational.from(3n, 2n)),
        period: makeRationalExpr(BigRational.from(2n, 1n)),
        count: 0n,
      }),
    ).toThrow(InvariantViolationError);
  });
});
