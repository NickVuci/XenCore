// Decimal ratio parser for notation input; this only validates and containers the value.
import type { ApproxRatio } from '../core/types';
import { InvariantViolationError } from '../core/errors';

const DECIMAL_RATIO_PATTERN = /^[+-]?\d+(?:\.\d+)?$/;

export function parseDecimalRatio(input: string): import('../core/types').ApproxRatio {
  const trimmed = input.trim();

  if (trimmed.length === 0) {
    throw new Error('Invalid decimal ratio notation');
  }

  if (!DECIMAL_RATIO_PATTERN.test(trimmed)) {
    throw new Error('Invalid decimal ratio notation');
  }

  // Policy: frequency ratios must be strictly positive; parser rejects <= 0.
  const numericValue = Number(trimmed);
  if (!Number.isFinite(numericValue) || numericValue <= 0) {
    throw new InvariantViolationError('Decimal ratio must be > 0');
  }

  const result: ApproxRatio = {
    kind: 'ApproxRatio',
    value: trimmed,
    meta: {
      source: 'decimalRatio',
      original: trimmed,
    },
  };

  return result;
}
