import { describe, expect, it } from 'vitest';

import { BigRational } from '../src/core/bigRational';
import { InvariantViolationError } from '../src/core/errors';
import {
  IntervalExpr,
  isIntervalExpr,
  makeEdStepExpr,
  makeMulExpr,
  makePowExpr,
  makeRationalExpr,
} from '../src/core/types';

function collectKinds(expr: IntervalExpr): string[] {
  if (expr.kind === 'mul') {
    return ['mul', ...expr.factors.flatMap((factor) => collectKinds(factor))];
  }
  if (expr.kind === 'pow') {
    return ['pow', ...collectKinds(expr.base)];
  }
  return [expr.kind];
}

describe('core/types IntervalExpr construction', () => {
  it('constructs valid node kinds and passes type guard', () => {
    const rational = makeRationalExpr(BigRational.from(3n, 2n));
    const edStep = makeEdStepExpr(7n, 12n, BigRational.from(2n, 1n));
    const power = makePowExpr(rational, -2n);
    const multiply = makeMulExpr([edStep, power]);

    expect(isIntervalExpr(rational)).toBe(true);
    expect(isIntervalExpr(edStep)).toBe(true);
    expect(isIntervalExpr(power)).toBe(true);
    expect(isIntervalExpr(multiply)).toBe(true);
  });

  it('rejects invalid invariant inputs', () => {
    expect(() => makeRationalExpr(BigRational.from(0n, 1n))).toThrow(
      InvariantViolationError,
    );
    expect(() => makeEdStepExpr(1n, 0n, BigRational.from(2n, 1n))).toThrow(
      InvariantViolationError,
    );
    expect(() => makeEdStepExpr(1n, 12n, BigRational.from(1n, 1n))).toThrow(
      InvariantViolationError,
    );
    expect(() => makeMulExpr([])).toThrow(InvariantViolationError);
    expect(() => makePowExpr(makeRationalExpr(BigRational.from(2n, 1n)), 0n)).toThrow(
      InvariantViolationError,
    );
  });

  it('type guard rejects malformed symbolic payloads', () => {
    expect(
      isIntervalExpr({
        kind: 'edStep',
        steps: 7n,
        divisions: 12n,
        period: BigRational.from(1n, 1n),
      }),
    ).toBe(false);
    expect(isIntervalExpr({ kind: 'mul', factors: [] })).toBe(false);
    expect(isIntervalExpr({ kind: 'pow', exponent: 0n })).toBe(false);
    expect(isIntervalExpr({ kind: 'unknown' })).toBe(false);
  });

  it('stays in exact symbolic kinds only', () => {
    const expression = makeMulExpr([
      makeEdStepExpr(5n, 19n, BigRational.from(3n, 1n)),
      makePowExpr(makeRationalExpr(BigRational.from(5n, 4n)), -3n),
    ]);

    const kinds = collectKinds(expression);
    for (const kind of kinds) {
      expect(['rational', 'edStep', 'mul', 'pow']).toContain(kind);
    }
  });
});
