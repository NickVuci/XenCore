export interface NotationParseSpec {}

import { BigRational } from '../core/bigRational';
import { InvariantViolationError, NonExactOperationError } from '../core/errors';
import { ApproxRatio } from '../core/types';
import { parseCents } from './cents';
import { parseDecimalRatio } from './decimalRatio';
import { parseFraction } from './ratio';

export type IntervalNotation = 'fraction' | 'decimalRatio' | 'cents';

export type ParsedNotation =
  | {
      notation: 'fraction';
      value: BigRational;
    }
  | {
      notation: 'decimalRatio' | 'cents';
      value: ApproxRatio;
    };

export function parseNotation(
  input: string,
  notation: IntervalNotation,
): ParsedNotation {
  if (notation === 'fraction') {
    return {
      notation,
      value: parseFraction(input),
    };
  }

  if (notation === 'decimalRatio') {
    return {
      notation,
      value: parseDecimalRatio(input),
    };
  }

  return {
    notation,
    value: parseCents(input),
  };
}

export function parseNotationAuto(input: string): ParsedNotation {
  const trimmed = input.trim();

  if (trimmed.endsWith('c')) {
    return parseNotation(trimmed, 'cents');
  }

  try {
    return parseNotation(trimmed, 'fraction');
  } catch (error) {
    if (!(error instanceof NonExactOperationError)) {
      throw error;
    }
  }

  try {
    return parseNotation(trimmed, 'decimalRatio');
  } catch (error) {
    if (error instanceof InvariantViolationError || error instanceof Error) {
      throw error;
    }
    throw new InvariantViolationError('Could not infer notation from input.');
  }
}
