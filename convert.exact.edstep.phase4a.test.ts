import { describe, expect, it } from 'vitest';

import { BigRational } from './src/core/bigRational';
import { NonExactOperationError } from './src/core/errors';
import { makeEdStepExpr, makeMulExpr, makePowExpr, makeRationalExpr } from './src/core/types';
import { edStepToRationalExact, isEdStepExactlyConvertible } from './src/convert/exact/edstep';
import {
  evaluateIntervalExprExactly,
  isIntervalExprExactlyEvaluable,
} from './src/convert/exact/predicates';

describe('convert/exact phase 4A ED-step handling', () => {
  it('converts integer-power ED-steps exactly', () => {
    const expr = makeEdStepExpr(24n, 12n, BigRational.from(2n, 1n));
    const exact = edStepToRationalExact(expr);

    expect(exact.eq(BigRational.from(4n, 1n))).toBe(true);
  });

  it('converts exact-root ED-steps exactly', () => {
    const expr = makeEdStepExpr(1n, 2n, BigRational.from(9n, 4n));
    const exact = edStepToRationalExact(expr);

    expect(exact.eq(BigRational.from(3n, 2n))).toBe(true);
  });

  it('rejects ED-steps that are not exactly rational', () => {
    const expr = makeEdStepExpr(1n, 12n, BigRational.from(2n, 1n));

    expect(() => edStepToRationalExact(expr)).toThrow(NonExactOperationError);
    expect(isEdStepExactlyConvertible(expr)).toBe(false);
  });

  it('evaluates composite symbolic expressions exactly when all terms are exact', () => {
    const exactEdStep = makeEdStepExpr(1n, 2n, BigRational.from(9n, 4n));
    const expr = makeMulExpr([
      exactEdStep,
      makePowExpr(makeRationalExpr(BigRational.from(5n, 4n)), -1n),
    ]);

    const evaluated = evaluateIntervalExprExactly(expr);
    expect(evaluated.eq(BigRational.from(6n, 5n))).toBe(true);
    expect(isIntervalExprExactlyEvaluable(expr)).toBe(true);
  });
});
