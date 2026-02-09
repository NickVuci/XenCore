import { describe, expect, it } from 'vitest';

import { BigRational } from '../src/core/bigRational';
import { InvariantViolationError, NonExactOperationError } from '../src/core/errors';
import { makeEdStepExpr, makeMulExpr, makeRationalExpr } from '../src/core/types';
import { evaluateIntervalExprExactly } from '../src/convert/exact/predicates';
import { iterateGenerator } from '../src/generators/iterate';

describe('generators/iterate phase 5B', () => {
  it('iterates forward deterministically from step 0 to steps-1', () => {
    const states = iterateGenerator({
      generator: makeRationalExpr(BigRational.from(3n, 2n)),
      start: makeRationalExpr(BigRational.from(1n, 1n)),
      steps: 4n,
    });

    expect(states.map((state) => state.step)).toEqual([0n, 1n, 2n, 3n]);
    expect(
      states.map((state) => evaluateIntervalExprExactly(state.value).toFractionString()),
    ).toEqual(['1/1', '3/2', '9/4', '27/8']);
  });

  it('canonicalizes start and generator structure before iterating', () => {
    const start = makeMulExpr([
      makeRationalExpr(BigRational.from(3n, 1n)),
      makeRationalExpr(BigRational.from(2n, 1n)),
    ]);
    const generator = makeMulExpr([
      makeRationalExpr(BigRational.from(5n, 1n)),
      makeRationalExpr(BigRational.from(4n, 1n)),
    ]);

    const first = iterateGenerator({ generator, start, steps: 1n });
    const second = iterateGenerator({ generator, start, steps: 1n });

    expect(
      evaluateIntervalExprExactly(first[0]?.value ?? makeRationalExpr(BigRational.from(1n)))
        .toFractionString(),
    ).toBe('6/1');
    expect(first).toEqual(second);
  });

  it('rejects invalid step counts and non-exact inputs', () => {
    expect(() =>
      iterateGenerator({
        generator: makeRationalExpr(BigRational.from(3n, 2n)),
        start: makeRationalExpr(BigRational.from(1n, 1n)),
        steps: 0n,
      }),
    ).toThrow(InvariantViolationError);

    expect(() =>
      iterateGenerator({
        generator: makeEdStepExpr(1n, 12n, BigRational.from(2n, 1n)),
        start: makeRationalExpr(BigRational.from(1n, 1n)),
        steps: 2n,
      }),
    ).toThrow(NonExactOperationError);
  });
});
