import { describe, expect, it } from 'vitest';

import { BigRational } from '../src/core/bigRational';
import { intervalExprStructuralKey } from '../src/core/equality';
import { InvariantViolationError, NonExactOperationError } from '../src/core/errors';
import { makeEdStepExpr, makeRationalExpr } from '../src/core/types';
import { evaluateIntervalExprExactly } from '../src/convert/exact/predicates';
import { buildGeneratorStack } from '../src/generators/stack';

describe('generators/stack phase 5C', () => {
  it('builds deterministic structural-order stacks with reduced pitch classes', () => {
    const stack = buildGeneratorStack({
      generator: makeRationalExpr(BigRational.from(3n, 2n)),
      period: makeRationalExpr(BigRational.from(2n, 1n)),
      count: 5n,
      order: 'structural',
    });

    const keys = stack.members.map((member) => intervalExprStructuralKey(member));
    const sortedKeys = [...keys].sort();

    expect(keys).toEqual(sortedKeys);
    expect(
      stack.members.map((member) => evaluateIntervalExprExactly(member).toFractionString()),
    ).toEqual(['1/1', '27/16', '3/2', '81/64', '9/8']);
  });

  it('supports explicit numeric ordering with structural tie-break fallback', () => {
    const stack = buildGeneratorStack({
      generator: makeRationalExpr(BigRational.from(3n, 2n)),
      period: makeRationalExpr(BigRational.from(2n, 1n)),
      count: 5n,
      order: 'numeric',
    });

    const values = stack.members.map((member) => evaluateIntervalExprExactly(member));
    const fractions = values.map((ratio) => ratio.toFractionString());
    expect(fractions).toEqual(['1/1', '9/8', '81/64', '3/2', '27/16']);

    for (let i = 1; i < values.length; i += 1) {
      const previous = values[i - 1];
      const current = values[i];
      if (previous !== undefined && current !== undefined) {
        expect(previous.cmp(current) <= 0).toBe(true);
      }
    }
  });

  it('deduplicates by reduced representative and enforces valid config', () => {
    const deduped = buildGeneratorStack({
      generator: makeRationalExpr(BigRational.from(2n, 1n)),
      period: makeRationalExpr(BigRational.from(2n, 1n)),
      count: 4n,
    });

    expect(deduped.members).toHaveLength(1);
    expect(evaluateIntervalExprExactly(deduped.members[0]!).toFractionString()).toBe('1/1');

    expect(() =>
      buildGeneratorStack({
        generator: makeRationalExpr(BigRational.from(3n, 2n)),
        period: makeRationalExpr(BigRational.from(2n, 1n)),
        count: 1n,
        includeUnison: false,
      }),
    ).toThrow(InvariantViolationError);

    expect(() =>
      buildGeneratorStack({
        generator: makeEdStepExpr(1n, 12n, BigRational.from(2n, 1n)),
        period: makeRationalExpr(BigRational.from(2n, 1n)),
        count: 2n,
      }),
    ).toThrow(NonExactOperationError);
  });
});
