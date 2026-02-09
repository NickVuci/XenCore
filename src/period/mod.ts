import { canonicalizeIntervalExpr } from '../core/equality';
import { BigRational } from '../core/bigRational';
import { evaluateIntervalExprExactly } from '../convert/exact/predicates';
import { InvariantViolationError } from '../core/errors';
import {
  IntervalExpr,
  makeMulExpr,
  makePowExpr,
  makeRationalExpr,
} from '../core/types';

export interface PeriodModSpec {}

export interface SymbolicPeriodClass {
  period: IntervalExpr;
  representative: IntervalExpr;
  shift: bigint;
}

/**
 * Applies an explicit symbolic period shift with no numeric reduction.
 */
export function applyPeriodShift(
  expr: IntervalExpr,
  period: IntervalExpr,
  shift: bigint,
): IntervalExpr {
  if (shift === 0n) {
    return canonicalizeIntervalExpr(expr);
  }

  return canonicalizeIntervalExpr(
    makeMulExpr([expr, makePowExpr(period, shift)]),
  );
}

export function createSymbolicPeriodClass(
  period: IntervalExpr,
  representative: IntervalExpr,
  shift: bigint = 0n,
): SymbolicPeriodClass {
  return {
    period: canonicalizeIntervalExpr(period),
    representative: canonicalizeIntervalExpr(representative),
    shift,
  };
}

export function canonicalizeSymbolicPeriodClass(
  input: SymbolicPeriodClass,
): SymbolicPeriodClass {
  return createSymbolicPeriodClass(input.period, input.representative, input.shift);
}

/**
 * Reduces an exact symbolic interval into a canonical exact period class.
 * Representative is normalized to [1/1, period).
 */
export function reduceExactIntervalExprToPeriodClass(
  expr: IntervalExpr,
  period: IntervalExpr,
): SymbolicPeriodClass {
  const canonicalPeriod = canonicalizeIntervalExpr(period);
  const periodRatio = evaluateIntervalExprExactly(canonicalPeriod);

  if (periodRatio.cmp(BigRational.from(1n, 1n)) <= 0) {
    throw new InvariantViolationError(
      'Period reduction requires a period strictly greater than 1/1.',
    );
  }

  const exprRatio = evaluateIntervalExprExactly(canonicalizeIntervalExpr(expr));
  let representativeRatio = exprRatio;
  let shift = 0n;

  while (representativeRatio.cmp(periodRatio) >= 0) {
    representativeRatio = representativeRatio.div(periodRatio);
    shift += 1n;
  }

  while (representativeRatio.cmp(BigRational.from(1n, 1n)) < 0) {
    representativeRatio = representativeRatio.mul(periodRatio);
    shift -= 1n;
  }

  return createSymbolicPeriodClass(
    canonicalPeriod,
    makeRationalExpr(representativeRatio),
    shift,
  );
}
