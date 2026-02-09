import { describe, expect, it } from 'vitest';

import { intervalExprStructuralKey } from '../src/core/equality';
import { BigRational } from '../src/core/bigRational';
import { makeRationalExpr } from '../src/core/types';
import { createSymbolicPeriodClass } from '../src/period/mod';
import { compareSymbolicPeriodClass } from '../src/period/ordering';

describe('period/ordering deterministic compare', () => {
  it('applies tie-break order: period, representative, then shift', () => {
    const p2 = makeRationalExpr(BigRational.from(2n, 1n));
    const p3 = makeRationalExpr(BigRational.from(3n, 1n));
    const r5 = makeRationalExpr(BigRational.from(5n, 1n));
    const r7 = makeRationalExpr(BigRational.from(7n, 1n));

    const byPeriodLeft = createSymbolicPeriodClass(p2, r5, 0n);
    const byPeriodRight = createSymbolicPeriodClass(p3, r5, 0n);
    expect(compareSymbolicPeriodClass(byPeriodLeft, byPeriodRight)).toBe(-1);

    const byRepresentativeLeft = createSymbolicPeriodClass(p2, r5, 0n);
    const byRepresentativeRight = createSymbolicPeriodClass(p2, r7, 0n);
    expect(compareSymbolicPeriodClass(byRepresentativeLeft, byRepresentativeRight)).toBe(
      -1,
    );

    const byShiftLeft = createSymbolicPeriodClass(p2, r5, 0n);
    const byShiftRight = createSymbolicPeriodClass(p2, r5, 1n);
    expect(compareSymbolicPeriodClass(byShiftLeft, byShiftRight)).toBe(-1);
  });

  it('sorts with deterministic order across mixed classes', () => {
    const p2 = makeRationalExpr(BigRational.from(2n, 1n));
    const p3 = makeRationalExpr(BigRational.from(3n, 1n));
    const r5 = makeRationalExpr(BigRational.from(5n, 1n));
    const r7 = makeRationalExpr(BigRational.from(7n, 1n));

    const a = createSymbolicPeriodClass(p2, r5, 0n);
    const b = createSymbolicPeriodClass(p2, r5, 1n);
    const c = createSymbolicPeriodClass(p2, r7, 0n);
    const d = createSymbolicPeriodClass(p3, r5, 0n);

    const values = [d, c, b, a];
    values.sort(compareSymbolicPeriodClass);

    const keys = values.map(
      (entry) =>
        `${intervalExprStructuralKey(entry.period)}|${intervalExprStructuralKey(entry.representative)}|${entry.shift.toString()}`,
    );

    expect(keys).toEqual([
      `${intervalExprStructuralKey(a.period)}|${intervalExprStructuralKey(a.representative)}|${a.shift.toString()}`,
      `${intervalExprStructuralKey(b.period)}|${intervalExprStructuralKey(b.representative)}|${b.shift.toString()}`,
      `${intervalExprStructuralKey(c.period)}|${intervalExprStructuralKey(c.representative)}|${c.shift.toString()}`,
      `${intervalExprStructuralKey(d.period)}|${intervalExprStructuralKey(d.representative)}|${d.shift.toString()}`,
    ]);
  });
});
