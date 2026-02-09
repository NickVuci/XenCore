// TODO: Define evaluator-based cents conversion contracts.
export interface ConvertUniversalCentsSpec {}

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

export type UniversalCentsInput = IntervalExpr | BigRational;

function resolveRatioValue(input: UniversalCentsInput): number {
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

export function evaluateToCents(
  input: UniversalCentsInput,
  options: UniversalFormatOptions,
): ApproxRatio {
  const ratioValue = resolveRatioValue(input);
  if (!Number.isFinite(ratioValue) || ratioValue <= 0) {
    throw new InvariantViolationError('Cents evaluation requires a finite positive ratio.');
  }

  const cents = 1200 * Math.log2(ratioValue);
  if (!Number.isFinite(cents)) {
    throw new InvariantViolationError('Cents evaluation produced a non-finite result.');
  }

  return {
    kind: 'ApproxRatio',
    value: formatApproxNumber(cents, options),
    meta: {
      source: 'cents',
      precision: options.precision,
      rounding: options.rounding,
      note: 'evaluated cents output',
    },
  };
}
