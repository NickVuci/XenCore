import { describe, expect, it } from 'vitest';

import { intervalExprStructuralKey } from '../src/core/equality';
import { BigRational } from '../src/core/bigRational';
import {
  makeMulExpr,
  makeRationalExpr,
} from '../src/core/types';
import {
  applyPeriodShift,
  canonicalizeSymbolicPeriodClass,
  createSymbolicPeriodClass,
} from '../src/period/mod';

describe('period/mod symbolic abstractions', () => {
  it('applies explicit period shift deterministically', () => {
    const expr = makeRationalExpr(BigRational.from(3n, 2n));
    const period = makeRationalExpr(BigRational.from(2n, 1n));

    const shiftedA = applyPeriodShift(expr, period, 2n);
    const shiftedB = applyPeriodShift(expr, period, 2n);

    expect(intervalExprStructuralKey(shiftedA)).toBe(intervalExprStructuralKey(shiftedB));
  });

  it('treats zero shift as canonicalized identity shift', () => {
    const r2 = makeRationalExpr(BigRational.from(2n, 1n));
    const r3 = makeRationalExpr(BigRational.from(3n, 1n));
    const expr = makeMulExpr([r3, r2]);
    const period = makeRationalExpr(BigRational.from(2n, 1n));

    const shifted = applyPeriodShift(expr, period, 0n);

    expect(intervalExprStructuralKey(shifted)).toBe(intervalExprStructuralKey(expr));
  });

  it('creates canonically stable symbolic period classes', () => {
    const r2 = makeRationalExpr(BigRational.from(2n, 1n));
    const r3 = makeRationalExpr(BigRational.from(3n, 1n));
    const r5 = makeRationalExpr(BigRational.from(5n, 1n));

    const periodA = makeMulExpr([r3, r2]);
    const periodB = makeMulExpr([r2, r3]);
    const representativeA = makeMulExpr([r5, r2]);
    const representativeB = makeMulExpr([r2, r5]);

    const a = canonicalizeSymbolicPeriodClass(
      createSymbolicPeriodClass(periodA, representativeA, 1n),
    );
    const b = canonicalizeSymbolicPeriodClass(
      createSymbolicPeriodClass(periodB, representativeB, 1n),
    );

    expect(intervalExprStructuralKey(a.period)).toBe(intervalExprStructuralKey(b.period));
    expect(intervalExprStructuralKey(a.representative)).toBe(
      intervalExprStructuralKey(b.representative),
    );
    expect(a.shift).toBe(b.shift);
  });
});
