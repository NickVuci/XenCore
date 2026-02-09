// TODO: Define approximation comparison contracts.
export interface ConvertApproxCompareSpec {}

import { InvariantViolationError } from '../../core/errors';
import { ApproxRatio } from '../../core/types';
import { ApproxCompareOptions } from '../types';

export interface ApproxComparisonResult {
  withinTolerance: boolean;
  absoluteDifference: string;
}

function parseStrictDecimal(value: string, label: string): number {
  const pattern = /^[+-]?\d+(?:\.\d+)?$/;
  if (!pattern.test(value)) {
    throw new InvariantViolationError(`${label} must be a plain decimal string.`);
  }

  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    throw new InvariantViolationError(`${label} must be finite.`);
  }

  return parsed;
}

export function compareApproxRatios(
  left: ApproxRatio,
  right: ApproxRatio,
  options: ApproxCompareOptions,
): ApproxComparisonResult {
  if (left.meta.source !== right.meta.source) {
    throw new InvariantViolationError(
      'Approximate comparison requires matching source units (for example cents vs cents).',
    );
  }

  const leftValue = parseStrictDecimal(left.value, 'Left ApproxRatio value');
  const rightValue = parseStrictDecimal(right.value, 'Right ApproxRatio value');
  const tolerance = parseStrictDecimal(
    options.tolerance.value,
    'Approximate comparison tolerance',
  );

  if (tolerance < 0) {
    throw new InvariantViolationError('Tolerance must be >= 0.');
  }

  const absoluteDifference = Math.abs(leftValue - rightValue);

  if (options.tolerance.kind === 'abs') {
    return {
      withinTolerance: absoluteDifference <= tolerance,
      absoluteDifference: absoluteDifference.toString(),
    };
  }

  const reference = Math.max(Math.abs(leftValue), Math.abs(rightValue));
  const threshold = reference === 0 ? tolerance : reference * tolerance;

  return {
    withinTolerance: absoluteDifference <= threshold,
    absoluteDifference: absoluteDifference.toString(),
  };
}
