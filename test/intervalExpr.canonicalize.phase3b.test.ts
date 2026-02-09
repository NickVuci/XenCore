import { describe, expect, it } from 'vitest';

import {
  canonicalizeIntervalExpr,
  equalIntervalExpr,
  intervalExprStructuralKey,
} from '../src/core/equality';
import {
  makeMulExpr,
  makePowExpr,
  makeRationalExpr,
} from '../src/core/types';
import { BigRational } from '../src/core/bigRational';

describe('core/equality canonicalization', () => {
  it('treats multiply factor order as commutative in canonical form', () => {
    const r2 = makeRationalExpr(BigRational.from(2n, 1n));
    const r3 = makeRationalExpr(BigRational.from(3n, 1n));

    const a = makeMulExpr([r2, r3]);
    const b = makeMulExpr([r3, r2]);

    expect(equalIntervalExpr(a, b)).toBe(true);
    expect(intervalExprStructuralKey(a)).toBe(intervalExprStructuralKey(b));
  });

  it('flattens nested multiply nodes', () => {
    const r2 = makeRationalExpr(BigRational.from(2n, 1n));
    const r3 = makeRationalExpr(BigRational.from(3n, 1n));
    const r5 = makeRationalExpr(BigRational.from(5n, 1n));

    const expr = makeMulExpr([r2, makeMulExpr([r3, r5])]);
    const canonical = canonicalizeIntervalExpr(expr);

    expect(canonical.kind).toBe('mul');
    if (canonical.kind === 'mul') {
      expect(canonical.factors.length).toBe(3);
    }
  });

  it('folds nested powers by multiplying exponents', () => {
    const r2 = makeRationalExpr(BigRational.from(2n, 1n));
    const expr = makePowExpr(makePowExpr(r2, 3n), -2n);
    const canonical = canonicalizeIntervalExpr(expr);

    expect(canonical.kind).toBe('pow');
    if (canonical.kind === 'pow') {
      expect(canonical.base.kind).toBe('rational');
      expect(canonical.exponent).toBe(-6n);
    }
  });

  it('collapses single-factor multiply into that factor', () => {
    const r2 = makeRationalExpr(BigRational.from(2n, 1n));
    const single = makeMulExpr([makePowExpr(r2, 2n)]);
    const canonical = canonicalizeIntervalExpr(single);

    expect(canonical.kind).toBe('pow');
  });

  it('does not perform aggressive algebraic simplification', () => {
    const r2 = makeRationalExpr(BigRational.from(2n, 1n));
    const expr = makeMulExpr([r2, makePowExpr(r2, -1n)]);
    const canonical = canonicalizeIntervalExpr(expr);

    expect(canonical.kind).toBe('mul');
    if (canonical.kind === 'mul') {
      expect(canonical.factors.length).toBe(2);
    }
  });
});
