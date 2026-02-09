import { evaluateIntervalExprExactly } from '../../convert/exact/predicates';
import {
  compareIntervalExprStructural,
  intervalExprStructuralKey,
} from '../../core/equality';
import { BigRational } from '../../core/bigRational';
import { InvariantViolationError } from '../../core/errors';
import { IntervalExpr, makeRationalExpr } from '../../core/types';
import { reduceExactIntervalExprToPeriodClass } from '../../period/mod';
import { SymbolicScale, SymbolicScaleOrder } from '../types';

export interface ScalesBuildFromIntervalsSpec {}

export interface BuildScaleFromIntervalsRequest {
  period: IntervalExpr;
  intervals: readonly IntervalExpr[];
  includeUnison?: boolean;
  order?: SymbolicScaleOrder;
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

export function buildScaleFromIntervals(
  input: BuildScaleFromIntervalsRequest,
): SymbolicScale {
  const includeUnison = input.includeUnison ?? true;
  const order = input.order ?? 'structural';
  const dedup = new Map<string, IntervalExpr>();

  const periodClass = reduceExactIntervalExprToPeriodClass(
    makeRationalExpr(BigRational.from(1n, 1n)),
    input.period,
  );

  if (includeUnison) {
    const unison = reduceExactIntervalExprToPeriodClass(
      makeRationalExpr(BigRational.from(1n, 1n)),
      input.period,
    );
    dedup.set(intervalExprStructuralKey(unison.representative), unison.representative);
  }

  for (const interval of input.intervals) {
    const reduced = reduceExactIntervalExprToPeriodClass(interval, input.period);
    const key = intervalExprStructuralKey(reduced.representative);
    if (!dedup.has(key)) {
      dedup.set(key, reduced.representative);
    }
  }

  const members = [...dedup.values()];
  if (members.length < 1) {
    throw new InvariantViolationError(
      'Scale construction from intervals produced no members.',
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
