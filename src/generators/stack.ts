import { evaluateIntervalExprExactly } from '../convert/exact/predicates';
import {
  compareIntervalExprStructural,
  intervalExprStructuralKey,
} from '../core/equality';
import { BigRational } from '../core/bigRational';
import { InvariantViolationError } from '../core/errors';
import { IntervalExpr, makeRationalExpr } from '../core/types';
import {
  SymbolicPeriodClass,
  reduceExactIntervalExprToPeriodClass,
} from '../period/mod';
import { iterateGenerator } from './iterate';

export interface GeneratorsStackSpec {}

export type SymbolicGeneratorOrder = 'structural' | 'numeric';

export interface SymbolicGeneratorStackInput {
  generator: IntervalExpr;
  period: IntervalExpr;
  count: bigint;
  includeUnison?: boolean;
  order?: SymbolicGeneratorOrder;
}

export interface SymbolicGeneratorStack {
  periodClass: SymbolicPeriodClass;
  members: readonly IntervalExpr[];
}

function compareRepresentativeNumeric(
  a: IntervalExpr,
  b: IntervalExpr,
): -1 | 0 | 1 {
  const left = evaluateIntervalExprExactly(a);
  const right = evaluateIntervalExprExactly(b);
  const ratioOrder = left.cmp(right);
  if (ratioOrder !== 0) {
    return ratioOrder;
  }
  return compareIntervalExprStructural(a, b);
}

export function buildGeneratorStack(
  input: SymbolicGeneratorStackInput,
): SymbolicGeneratorStack {
  if (input.count < 1n) {
    throw new InvariantViolationError('Generator stack requires count >= 1.');
  }

  const includeUnison = input.includeUnison ?? true;
  const order = input.order ?? 'structural';

  const iteration = iterateGenerator({
    generator: input.generator,
    start: makeRationalExpr(BigRational.from(1n, 1n)),
    steps: input.count,
  });

  const periodClass = reduceExactIntervalExprToPeriodClass(
    makeRationalExpr(BigRational.from(1n, 1n)),
    input.period,
  );

  const dedup = new Map<string, IntervalExpr>();
  for (const state of iteration) {
    if (!includeUnison && state.step === 0n) {
      continue;
    }

    const reduced = reduceExactIntervalExprToPeriodClass(state.value, input.period);
    const key = intervalExprStructuralKey(reduced.representative);
    if (!dedup.has(key)) {
      dedup.set(key, reduced.representative);
    }
  }

  const members = [...dedup.values()];
  if (members.length < 1) {
    throw new InvariantViolationError(
      'Generator stack produced no members after filtering.',
    );
  }

  members.sort((left, right) => {
    if (order === 'numeric') {
      return compareRepresentativeNumeric(left, right);
    }
    return compareIntervalExprStructural(left, right);
  });

  return {
    periodClass,
    members,
  };
}
