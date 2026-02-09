import { describe, expect, it } from 'vitest';

import {
  compareIntervalExprStructural,
  equalIntervalExpr,
  intervalExprStructuralKey,
} from '../src/core/equality';
import { stableHashIntervalExpr } from '../src/core/hash';
import {
  makeMulExpr,
  makePowExpr,
  makeRationalExpr,
} from '../src/core/types';
import { BigRational } from '../src/core/bigRational';

describe('core/equality + core/hash symbolic behavior', () => {
  it('compares structurally equivalent expressions as equal with same hash', () => {
    const r2 = makeRationalExpr(BigRational.from(2n, 1n));
    const r3 = makeRationalExpr(BigRational.from(3n, 1n));

    const a = makeMulExpr([makePowExpr(r2, 3n), r3]);
    const b = makeMulExpr([r3, makePowExpr(makePowExpr(r2, 1n), 3n)]);

    expect(equalIntervalExpr(a, b)).toBe(true);
    expect(intervalExprStructuralKey(a)).toBe(intervalExprStructuralKey(b));
    expect(stableHashIntervalExpr(a)).toBe(stableHashIntervalExpr(b));
  });

  it('keeps distinct structural keys for non-equivalent expressions', () => {
    const r2 = makeRationalExpr(BigRational.from(2n, 1n));
    const r3 = makeRationalExpr(BigRational.from(3n, 1n));

    const a = makeMulExpr([makePowExpr(r2, 3n), r3]);
    const b = makeMulExpr([makePowExpr(r2, 2n), r3]);

    expect(equalIntervalExpr(a, b)).toBe(false);
    expect(intervalExprStructuralKey(a)).not.toBe(intervalExprStructuralKey(b));
  });

  it('provides deterministic structural comparison ordering', () => {
    const r2 = makeRationalExpr(BigRational.from(2n, 1n));
    const r3 = makeRationalExpr(BigRational.from(3n, 1n));

    const left = makeMulExpr([r2, makePowExpr(r3, -1n)]);
    const right = makeMulExpr([r2, makePowExpr(r3, -2n)]);

    const forward = compareIntervalExprStructural(left, right);
    const reverse = compareIntervalExprStructural(right, left);

    expect(forward).not.toBe(0);
    expect(reverse).toBe(-forward);
    expect(compareIntervalExprStructural(left, left)).toBe(0);
  });
});
