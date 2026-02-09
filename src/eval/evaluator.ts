// TODO: Define evaluator interface and contracts.
export interface EvalEvaluatorSpec {}

import { BigRational } from '../core/bigRational';
import { InvariantViolationError } from '../core/errors';
import { IntervalExpr } from '../core/types';
import { RoundingMode, UniversalFormatOptions } from '../convert/types';
import { evaluateIntervalExprExactly } from '../convert/exact/predicates';

function absNumber(value: number): number {
  return value < 0 ? -value : value;
}

function assertFinitePositive(value: number, label: string): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new InvariantViolationError(`${label} must be a finite number > 0.`);
  }
}

function normalizeNegativeZero(input: string): string {
  return /^-0(?:\.0+)?$/.test(input) ? input.slice(1) : input;
}

function parseIntegerField(value: number, min: number, label: string): void {
  if (!Number.isInteger(value) || value < min) {
    throw new InvariantViolationError(`${label} must be an integer >= ${min.toString()}.`);
  }
}

function roundToIntegerWithMode(value: number, mode: RoundingMode): number {
  const epsilon = 1e-12;
  if (mode === 'floor') {
    return Math.floor(value);
  }
  if (mode === 'ceil') {
    return Math.ceil(value);
  }
  if (mode === 'trunc') {
    return value < 0 ? Math.ceil(value) : Math.floor(value);
  }
  if (mode === 'halfUp') {
    return value >= 0 ? Math.floor(value + 0.5) : Math.ceil(value - 0.5);
  }

  const base = Math.floor(value);
  const fraction = value - base;
  if (fraction < 0.5 - epsilon) {
    return base;
  }
  if (fraction > 0.5 + epsilon) {
    return base + 1;
  }
  return base % 2 === 0 ? base : base + 1;
}

function formatFixed(value: number, decimals: number, rounding: RoundingMode): string {
  const scale = 10 ** decimals;
  if (!Number.isFinite(scale) || scale <= 0) {
    throw new InvariantViolationError('Precision scale overflow during fixed rounding.');
  }

  const roundedInteger = roundToIntegerWithMode(value * scale, rounding);
  const rounded = roundedInteger / scale;
  return normalizeNegativeZero(rounded.toFixed(decimals));
}

function formatSignificant(value: number, digits: number, rounding: RoundingMode): string {
  if (value === 0) {
    return '0';
  }

  const magnitude = Math.floor(Math.log10(absNumber(value)));
  const decimals = digits - magnitude - 1;

  if (decimals >= 0) {
    return formatFixed(value, decimals, rounding);
  }

  const coarseScale = 10 ** (-decimals);
  if (!Number.isFinite(coarseScale) || coarseScale <= 0) {
    throw new InvariantViolationError('Precision scale overflow during significant rounding.');
  }

  const roundedInteger = roundToIntegerWithMode(value / coarseScale, rounding);
  const rounded = roundedInteger * coarseScale;
  return normalizeNegativeZero(rounded.toFixed(0));
}

export function validateUniversalFormatOptions(options: UniversalFormatOptions): void {
  if (options.precision.kind === 'fixed') {
    parseIntegerField(options.precision.decimals, 0, 'Fixed precision decimals');
    return;
  }

  parseIntegerField(options.precision.digits, 1, 'Significant precision digits');
}

export function ratioToApproxNumber(value: BigRational): number {
  const numerator = Number(value.num);
  const denominator = Number(value.den);
  const numeric = numerator / denominator;

  assertFinitePositive(numeric, 'Ratio value');
  return numeric;
}

export function evaluateIntervalExprApproximately(expr: IntervalExpr): number {
  if (expr.kind === 'rational') {
    return ratioToApproxNumber(expr.value);
  }

  if (expr.kind === 'edStep') {
    const period = ratioToApproxNumber(expr.period);
    const exponent = Number(expr.steps) / Number(expr.divisions);
    const value = Math.pow(period, exponent);
    assertFinitePositive(value, 'ED-step evaluation');
    return value;
  }

  if (expr.kind === 'mul') {
    let result = 1;
    for (const factor of expr.factors) {
      result *= evaluateIntervalExprApproximately(factor);
    }
    assertFinitePositive(result, 'Multiplicative interval evaluation');
    return result;
  }

  const base = evaluateIntervalExprApproximately(expr.base);
  const exponent = Number(expr.exponent);
  const value = Math.pow(base, exponent);
  assertFinitePositive(value, 'Power interval evaluation');
  return value;
}

export function evaluateIntervalExprExactlyOrThrow(expr: IntervalExpr): BigRational {
  return evaluateIntervalExprExactly(expr);
}

export function formatApproxNumber(
  value: number,
  options: UniversalFormatOptions,
): string {
  if (!Number.isFinite(value)) {
    throw new InvariantViolationError('Approximate formatting requires a finite value.');
  }

  validateUniversalFormatOptions(options);

  if (options.precision.kind === 'fixed') {
    return formatFixed(value, options.precision.decimals, options.rounding);
  }

  return formatSignificant(value, options.precision.digits, options.rounding);
}
