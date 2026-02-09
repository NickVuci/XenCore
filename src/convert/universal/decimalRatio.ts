// TODO: Define evaluator-based decimal ratio conversion contracts.
export interface ConvertUniversalDecimalRatioSpec {}

import { BigRational } from '../../core/bigRational';
import { InvariantViolationError, NonExactOperationError } from '../../core/errors';
import { ApproxRatio, IntervalExpr } from '../../core/types';
import { UniversalFormatOptions } from '../types';
import {
  evaluateIntervalExprApproximately,
  evaluateIntervalExprExactlyOrThrow,
  formatApproxNumber,
  ratioToApproxNumber,
} from '../../eval/evaluator';

export type UniversalDecimalInput = IntervalExpr | BigRational;

function resolveApproxRatioValue(input: UniversalDecimalInput): number {
  if (input instanceof BigRational) {
    return ratioToApproxNumber(input);
  }

  try {
    return ratioToApproxNumber(evaluateIntervalExprExactlyOrThrow(input));
  } catch (error) {
    if (!(error instanceof NonExactOperationError)) {
      throw error;
    }
    return evaluateIntervalExprApproximately(input);
  }
}

export function evaluateToDecimalRatio(
  input: UniversalDecimalInput,
  options: UniversalFormatOptions,
): ApproxRatio {
  const ratioValue = resolveApproxRatioValue(input);
  if (!Number.isFinite(ratioValue) || ratioValue <= 0) {
    throw new InvariantViolationError(
      'Decimal-ratio evaluation requires a finite positive ratio value.',
    );
  }

  return {
    kind: 'ApproxRatio',
    value: formatApproxNumber(ratioValue, options),
    meta: {
      source: 'decimalRatio',
      precision: options.precision,
      rounding: options.rounding,
      note: 'evaluated decimal ratio output',
    },
  };
}
