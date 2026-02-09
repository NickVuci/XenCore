import { describe, expect, it } from 'vitest';

import { BigRational } from '../src/core/bigRational';
import { InvariantViolationError, NonExactOperationError } from '../src/core/errors';
import { makeEdStepExpr, makeRationalExpr } from '../src/core/types';
import { evaluateIntervalExprExactly } from '../src/convert/exact/predicates';
import { reduceExactIntervalExprToPeriodClass } from '../src/period/mod';

describe('period/mod phase 5A reduction', () => {
  it('reduces exact intervals into [1/1, period) with deterministic shift', () => {
    const period = makeRationalExpr(BigRational.from(2n, 1n));
    const reduced = reduceExactIntervalExprToPeriodClass(
      makeRationalExpr(BigRational.from(9n, 4n)),
      period,
    );

    expect(evaluateIntervalExprExactly(reduced.representative).toFractionString()).toBe(
      '9/8',
    );
    expect(reduced.shift).toBe(1n);
  });

  it('handles sub-unison values by applying negative shifts', () => {
    const period = makeRationalExpr(BigRational.from(2n, 1n));
    const reduced = reduceExactIntervalExprToPeriodClass(
      makeRationalExpr(BigRational.from(3n, 4n)),
      period,
    );

    expect(evaluateIntervalExprExactly(reduced.representative).toFractionString()).toBe(
      '3/2',
    );
    expect(reduced.shift).toBe(-1n);
  });

  it('enforces representative range invariant for reduced outputs', () => {
    const period = makeRationalExpr(BigRational.from(3n, 1n));
    const reduced = reduceExactIntervalExprToPeriodClass(
      makeRationalExpr(BigRational.from(81n, 10n)),
      period,
    );

    const representative = evaluateIntervalExprExactly(reduced.representative);
    const reducedPeriod = evaluateIntervalExprExactly(reduced.period);
    const unison = BigRational.from(1n, 1n);

    expect(representative.cmp(unison) >= 0).toBe(true);
    expect(representative.cmp(reducedPeriod) < 0).toBe(true);
  });

  it('rejects invalid period values and non-exact symbolic inputs', () => {
    expect(() =>
      reduceExactIntervalExprToPeriodClass(
        makeRationalExpr(BigRational.from(3n, 2n)),
        makeRationalExpr(BigRational.from(1n, 1n)),
      ),
    ).toThrow(InvariantViolationError);

    expect(() =>
      reduceExactIntervalExprToPeriodClass(
        makeRationalExpr(BigRational.from(3n, 2n)),
        makeRationalExpr(BigRational.from(3n, 4n)),
      ),
    ).toThrow(InvariantViolationError);

    expect(() =>
      reduceExactIntervalExprToPeriodClass(
        makeEdStepExpr(1n, 12n, BigRational.from(2n, 1n)),
        makeRationalExpr(BigRational.from(2n, 1n)),
      ),
    ).toThrow(NonExactOperationError);
  });
});
