// TODO: Define equal-division fit approximation contracts.
export interface ConvertApproxEdFitSpec {}

import { BigRational } from '../../core/bigRational';
import { InvariantViolationError, NonExactOperationError } from '../../core/errors';
import { ApproxRatio, IntervalExpr, makeEdStepExpr } from '../../core/types';
import { UniversalFormatOptions } from '../types';
import {
  evaluateIntervalExprApproximately,
  evaluateIntervalExprExactlyOrThrow,
  formatApproxNumber,
  ratioToApproxNumber,
} from '../../eval/evaluator';

export interface EdFitOptions {
  divisions: bigint;
  period: BigRational;
  format: UniversalFormatOptions;
}

export interface EdFitResult {
  kind: 'edFit';
  steps: bigint;
  fittedEdStep: ReturnType<typeof makeEdStepExpr>;
  fittedRatio: ApproxRatio;
  centsError: ApproxRatio;
}

function parseStrictDecimal(value: string): number {
  const pattern = /^[+-]?\d+(?:\.\d+)?$/;
  if (!pattern.test(value)) {
    throw new InvariantViolationError('ApproxRatio value must be a plain decimal string.');
  }
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    throw new InvariantViolationError('ApproxRatio value must be finite.');
  }
  return parsed;
}

function resolveTargetRatio(target: IntervalExpr | BigRational | ApproxRatio): number {
  if (target instanceof BigRational) {
    return ratioToApproxNumber(target);
  }

  if ('kind' in target && target.kind === 'ApproxRatio') {
    const raw = parseStrictDecimal(target.value);
    if (target.meta.source === 'cents') {
      const ratioFromCents = Math.pow(2, raw / 1200);
      if (!Number.isFinite(ratioFromCents) || ratioFromCents <= 0) {
        throw new InvariantViolationError('Cents-derived ratio is invalid for ED fit.');
      }
      return ratioFromCents;
    }

    if (raw <= 0) {
      throw new InvariantViolationError('ED fit requires a strictly positive ratio target.');
    }

    return raw;
  }

  try {
    return ratioToApproxNumber(evaluateIntervalExprExactlyOrThrow(target));
  } catch (error) {
    if (!(error instanceof NonExactOperationError)) {
      throw error;
    }
    return evaluateIntervalExprApproximately(target);
  }
}

function candidateErrorCents(
  targetRatio: number,
  period: number,
  divisions: number,
  steps: bigint,
): { fittedRatio: number; centsError: number } {
  const exponent = Number(steps) / divisions;
  const fittedRatio = Math.pow(period, exponent);
  const centsError = 1200 * Math.log2(fittedRatio / targetRatio);

  return { fittedRatio, centsError };
}

export function fitNearestEdStep(
  target: IntervalExpr | BigRational | ApproxRatio,
  options: EdFitOptions,
): EdFitResult {
  if (options.divisions < 1n) {
    throw new InvariantViolationError('ED fit requires divisions >= 1.');
  }

  if (options.period.num <= 0n || options.period.num === options.period.den) {
    throw new InvariantViolationError(
      'ED fit requires a strictly positive non-unison period.',
    );
  }

  const targetRatio = resolveTargetRatio(target);
  if (!Number.isFinite(targetRatio) || targetRatio <= 0) {
    throw new InvariantViolationError('ED fit target ratio must be finite and positive.');
  }

  const period = ratioToApproxNumber(options.period);
  const divisions = Number(options.divisions);
  const estimate = divisions * (Math.log(targetRatio) / Math.log(period));

  const lower = BigInt(Math.floor(estimate));
  const upper = BigInt(Math.ceil(estimate));

  const lowerCandidate = candidateErrorCents(targetRatio, period, divisions, lower);
  const upperCandidate = candidateErrorCents(targetRatio, period, divisions, upper);

  const useLower =
    Math.abs(lowerCandidate.centsError) < Math.abs(upperCandidate.centsError) ||
    (Math.abs(lowerCandidate.centsError) === Math.abs(upperCandidate.centsError) &&
      lower <= upper);

  const bestSteps = useLower ? lower : upper;
  const best = useLower ? lowerCandidate : upperCandidate;

  return {
    kind: 'edFit',
    steps: bestSteps,
    fittedEdStep: makeEdStepExpr(bestSteps, options.divisions, options.period),
    fittedRatio: {
      kind: 'ApproxRatio',
      value: formatApproxNumber(best.fittedRatio, options.format),
      meta: {
        source: 'decimalRatio',
        precision: options.format.precision,
        rounding: options.format.rounding,
        note: 'nearest ED-step fitted decimal ratio',
      },
    },
    centsError: {
      kind: 'ApproxRatio',
      value: formatApproxNumber(best.centsError, options.format),
      meta: {
        source: 'cents',
        precision: options.format.precision,
        rounding: options.format.rounding,
        note: 'signed cents error of ED-step fit',
      },
    },
  };
}
