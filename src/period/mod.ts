import { canonicalizeIntervalExpr } from '../core/equality';
import { IntervalExpr, makeMulExpr, makePowExpr } from '../core/types';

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
