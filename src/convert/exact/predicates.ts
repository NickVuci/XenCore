import { normalizeIntervalValue, intervalValueToRational } from '../../core/intervalValue';
export interface ConvertExactPredicatesSpec {}

import { BigRational } from '../../core/bigRational';
import { InvariantViolationError, NonExactOperationError } from '../../core/errors';
import { IntervalExpr } from '../../core/types';
import { edStepToRationalExact } from './edstep';

function absBigInt(value: bigint): bigint {
  return value < 0n ? -value : value;
}

function powRationalInteger(base: BigRational, exponent: bigint): BigRational {
  if (exponent === 0n) {
    return BigRational.from(1n, 1n);
  }

  let currentExponent = absBigInt(exponent);
  let currentBase = base;
  let result = BigRational.from(1n, 1n);

  while (currentExponent > 0n) {
    if (currentExponent % 2n === 1n) {
      result = result.mul(currentBase);
    }

    currentBase = currentBase.mul(currentBase);
    currentExponent /= 2n;
  }

  return exponent > 0n ? result : result.inv();
}

// Rational expressions retain the direct arithmetic path, even for large
// unfactored integers. A non-rational leaf may cancel in the full product.
export function evaluateIntervalExprExactly(expr: IntervalExpr): BigRational {
  try {
    return evaluateRationalTree(expr);
  } catch (error) {
    if (!(error instanceof NonExactOperationError) || expr.kind === 'edStep') throw error;
    return intervalValueToRational(normalizeIntervalValue(expr));
  }
}

function evaluateRationalTree(expr: IntervalExpr): BigRational {
  if (expr.kind === 'rational') {
    return expr.value;
  }

  if (expr.kind === 'edStep') {
    return edStepToRationalExact(expr);
  }

  if (expr.kind === 'mul') {
    if (expr.factors.length < 1) {
      throw new InvariantViolationError(
        'Exact interval evaluation requires at least one multiplicative factor.'
      );
    }

    let result = BigRational.from(1n, 1n);
    for (const factor of expr.factors) {
      result = result.mul(evaluateRationalTree(factor));
    }
    return result;
  }

  if (expr.exponent === 0n) {
    throw new InvariantViolationError(
      'Exact interval evaluation rejects zero-power symbolic expressions.'
    );
  }

  return powRationalInteger(evaluateRationalTree(expr.base), expr.exponent);
}

export function isIntervalExprExactlyEvaluable(expr: IntervalExpr): boolean {
  try {
    evaluateIntervalExprExactly(expr);
    return true;
  } catch (error) {
    if (error instanceof NonExactOperationError || error instanceof InvariantViolationError) {
      return false;
    }
    throw error;
  }
}
