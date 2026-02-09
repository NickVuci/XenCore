import { BigRational } from '../../core/bigRational';
import { InvariantViolationError } from '../../core/errors';
import { ApproxMeta, ApproxRatio } from '../../core/types';
import { formatApproxNumber } from '../../eval/evaluator';
import { parseNotation, type IntervalNotation } from '../../notations/parse';
import { fitRationalApproximation, type RationalFitConstraints } from '../approx/rationalFit';
import { UniversalFormatOptions } from '../types';
import { evaluateToCents } from './cents';
import { evaluateToDecimalRatio } from './decimalRatio';

export interface ConvertUniversalNotationSpec {}

export interface NotationInput {
  notation: IntervalNotation;
  value: string;
}

export interface ConvertNotationOptions {
  format: UniversalFormatOptions;
  rationalFit?: RationalFitConstraints;
  /** When true (default), cents output includes the trailing `c` suffix. */
  centsSuffix?: boolean;
}

export interface NotationConversionResult {
  from: IntervalNotation;
  to: IntervalNotation;
  value: string;
  exactness: 'exact' | 'approx';
  exactRatio?: BigRational;
  approxValue?: ApproxRatio;
  note?: string;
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

function withOptionalOriginal(
  meta: Omit<ApproxMeta, 'original'>,
  original: string | undefined,
): ApproxMeta {
  if (original === undefined) {
    return meta;
  }
  return {
    ...meta,
    original,
  };
}

function toDecimalRatioApprox(
  input: NotationInput,
  format: UniversalFormatOptions,
): ApproxRatio {
  const parsed = parseNotation(input.value, input.notation);

  if (parsed.notation === 'fraction') {
    return evaluateToDecimalRatio(parsed.value, format);
  }

  if (parsed.notation === 'decimalRatio') {
    const numeric = parseStrictDecimal(parsed.value.value, 'Decimal-ratio value');
    return {
      kind: 'ApproxRatio',
      value: formatApproxNumber(numeric, format),
      meta: withOptionalOriginal(
        {
          source: 'decimalRatio',
          precision: format.precision,
          rounding: format.rounding,
          note: 'formatted decimal-ratio output',
        },
        parsed.value.meta.original,
      ),
    };
  }

  const centsValue = parseStrictDecimal(parsed.value.value, 'Cents value');
  const ratio = Math.pow(2, centsValue / 1200);
  if (!Number.isFinite(ratio) || ratio <= 0) {
    throw new InvariantViolationError('Cents conversion produced an invalid decimal ratio.');
  }

  return {
    kind: 'ApproxRatio',
    value: formatApproxNumber(ratio, format),
    meta: withOptionalOriginal(
      {
        source: 'decimalRatio',
        precision: format.precision,
        rounding: format.rounding,
        note: 'converted from cents',
      },
      parsed.value.meta.original,
    ),
  };
}

function toCentsApprox(input: NotationInput, format: UniversalFormatOptions): ApproxRatio {
  const parsed = parseNotation(input.value, input.notation);

  if (parsed.notation === 'fraction') {
    return evaluateToCents(parsed.value, format);
  }

  if (parsed.notation === 'cents') {
    const numeric = parseStrictDecimal(parsed.value.value, 'Cents value');
    return {
      kind: 'ApproxRatio',
      value: formatApproxNumber(numeric, format),
      meta: withOptionalOriginal(
        {
          source: 'cents',
          precision: format.precision,
          rounding: format.rounding,
          note: 'formatted cents output',
        },
        parsed.value.meta.original,
      ),
    };
  }

  const ratio = parseStrictDecimal(parsed.value.value, 'Decimal-ratio value');
  if (ratio <= 0) {
    throw new InvariantViolationError('Cents conversion requires a strictly positive ratio.');
  }

  const cents = 1200 * Math.log2(ratio);
  if (!Number.isFinite(cents)) {
    throw new InvariantViolationError('Decimal-ratio conversion produced invalid cents.');
  }

  return {
    kind: 'ApproxRatio',
    value: formatApproxNumber(cents, format),
    meta: withOptionalOriginal(
      {
        source: 'cents',
        precision: format.precision,
        rounding: format.rounding,
        note: 'converted from decimal ratio',
      },
      parsed.value.meta.original,
    ),
  };
}

export function convertIntervalNotation(
  input: NotationInput,
  target: IntervalNotation,
  options: ConvertNotationOptions,
): NotationConversionResult {
  if (target === 'fraction') {
    const parsed = parseNotation(input.value, input.notation);
    if (parsed.notation === 'fraction') {
      return {
        from: input.notation,
        to: target,
        value: parsed.value.toFractionString(),
        exactness: 'exact',
        exactRatio: parsed.value,
      };
    }

    if (options.rationalFit === undefined) {
      throw new InvariantViolationError(
        'Converting decimal or cents notation to fraction requires explicit rational-fit constraints.',
      );
    }

    const decimalTarget = toDecimalRatioApprox(input, options.format);
    const fit = fitRationalApproximation(decimalTarget, options.rationalFit, options.format);

    return {
      from: input.notation,
      to: target,
      value: fit.candidate.toFractionString(),
      exactness: fit.isExactMatch ? 'exact' : 'approx',
      exactRatio: fit.candidate,
      approxValue: decimalTarget,
      note: fit.isExactMatch
        ? 'exact match under rational-fit constraints'
        : 'approximation under rational-fit constraints',
    };
  }

  if (target === 'decimalRatio') {
    const approx = toDecimalRatioApprox(input, options.format);
    return {
      from: input.notation,
      to: target,
      value: approx.value,
      exactness: 'approx',
      approxValue: approx,
    };
  }

  const approx = toCentsApprox(input, options.format);
  const includeSuffix = options.centsSuffix ?? true;
  return {
    from: input.notation,
    to: target,
    value: includeSuffix ? `${approx.value}c` : approx.value,
    exactness: 'approx',
    approxValue: approx,
  };
}
