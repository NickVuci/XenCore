// TODO: Define rational fit approximation contracts.
export interface ConvertApproxRationalFitSpec {}

import { BigRational } from '../../core/bigRational';
import { InvariantViolationError } from '../../core/errors';
import { ApproxRatio } from '../../core/types';
import { UniversalFormatOptions } from '../types';
import { formatApproxNumber } from '../../eval/evaluator';

export interface RationalFitConstraints {
  maxDenominator: bigint;
  maxNumerator?: bigint;
}

export interface RationalFitResult {
  kind: 'rationalFit';
  candidate: BigRational;
  isExactMatch: boolean;
  absoluteError: ApproxRatio;
  relativeError: ApproxRatio;
}

function absBigInt(value: bigint): bigint {
  return value < 0n ? -value : value;
}

function parseStrictPositiveDecimal(input: string): BigRational {
  const pattern = /^\d+(?:\.\d+)?$/;
  const trimmed = input.trim();

  if (!pattern.test(trimmed)) {
    throw new InvariantViolationError('Rational fit target must be a positive decimal string.');
  }

  if (trimmed.includes('.')) {
    const [rawWhole, rawFraction] = trimmed.split('.');
    if (rawWhole === undefined || rawFraction === undefined) {
      throw new InvariantViolationError('Invalid decimal target for rational fit.');
    }

    const scale = 10n ** BigInt(rawFraction.length);
    const whole = BigInt(rawWhole);
    const fraction = BigInt(rawFraction);
    return BigRational.from(whole * scale + fraction, scale);
  }

  return BigRational.from(BigInt(trimmed), 1n);
}

function compareFractions(
  aNum: bigint,
  aDen: bigint,
  bNum: bigint,
  bDen: bigint,
): -1 | 0 | 1 {
  const left = aNum * bDen;
  const right = bNum * aDen;
  if (left < right) {
    return -1;
  }
  if (left > right) {
    return 1;
  }
  return 0;
}

function absDifference(target: BigRational, numerator: bigint, denominator: bigint): BigRational {
  const left = target.num * denominator;
  const right = numerator * target.den;
  const diff = absBigInt(left - right);
  const commonDenominator = target.den * denominator;
  return BigRational.from(diff, commonDenominator);
}

function toApproxError(value: BigRational, format: UniversalFormatOptions): ApproxRatio {
  const numeric = Number(value.num) / Number(value.den);
  if (!Number.isFinite(numeric)) {
    throw new InvariantViolationError('Rational-fit error could not be represented numerically.');
  }

  return {
    kind: 'ApproxRatio',
    value: formatApproxNumber(numeric, format),
    meta: {
      source: 'other',
      precision: format.precision,
      rounding: format.rounding,
      note: 'rational approximation error',
    },
  };
}

export function fitRationalApproximation(
  target: ApproxRatio,
  constraints: RationalFitConstraints,
  format: UniversalFormatOptions,
): RationalFitResult {
  if (constraints.maxDenominator < 1n) {
    throw new InvariantViolationError('Rational-fit maxDenominator must be >= 1.');
  }

  if (constraints.maxNumerator !== undefined && constraints.maxNumerator < 1n) {
    throw new InvariantViolationError('Rational-fit maxNumerator must be >= 1 when set.');
  }

  const targetRatio = parseStrictPositiveDecimal(target.value);
  if (targetRatio.num <= 0n) {
    throw new InvariantViolationError('Rational-fit target must be strictly positive.');
  }

  let bestNumerator = 0n;
  let bestDenominator = 1n;
  let bestError: BigRational | null = null;

  for (let denominator = 1n; denominator <= constraints.maxDenominator; denominator += 1n) {
    const scaled = targetRatio.num * denominator;
    const floorNumerator = scaled / targetRatio.den;

    const candidates = [floorNumerator, floorNumerator + 1n];
    for (const numerator of candidates) {
      if (numerator < 1n) {
        continue;
      }

      if (
        constraints.maxNumerator !== undefined &&
        numerator > constraints.maxNumerator
      ) {
        continue;
      }

      const error = absDifference(targetRatio, numerator, denominator);
      if (bestError === null) {
        bestNumerator = numerator;
        bestDenominator = denominator;
        bestError = error;
        continue;
      }

      const compareError = error.cmp(bestError);
      if (compareError < 0) {
        bestNumerator = numerator;
        bestDenominator = denominator;
        bestError = error;
        continue;
      }

      if (compareError === 0) {
        const compareDenominator = compareFractions(
          denominator,
          1n,
          bestDenominator,
          1n,
        );

        if (
          compareDenominator < 0 ||
          (compareDenominator === 0 && numerator < bestNumerator)
        ) {
          bestNumerator = numerator;
          bestDenominator = denominator;
          bestError = error;
        }
      }
    }
  }

  if (bestError === null) {
    throw new InvariantViolationError(
      'Rational-fit constraints produced no candidate approximation.',
    );
  }

  const candidate = BigRational.from(bestNumerator, bestDenominator);
  const relativeError =
    targetRatio.num === 0n ? BigRational.from(0n, 1n) : bestError.div(targetRatio);

  return {
    kind: 'rationalFit',
    candidate,
    isExactMatch: bestError.num === 0n,
    absoluteError: toApproxError(bestError, format),
    relativeError: toApproxError(relativeError, format),
  };
}
