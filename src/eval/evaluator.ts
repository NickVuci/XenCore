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

function stripLeadingZeros(input: string): string {
  const normalized = input.replace(/^0+(?=\d)/, '');
  return normalized.length === 0 ? '0' : normalized;
}

function toPlainNumberString(input: number): string {
  if (!Number.isFinite(input)) {
    throw new InvariantViolationError('Plain-number formatting requires a finite value.');
  }

  const normalizedZero = Object.is(input, -0) ? 0 : input;
  const raw = normalizedZero.toString();
  if (!/[eE]/.test(raw)) {
    return raw;
  }

  const exponentMatch = raw.match(/^([+-]?)(\d+)(?:\.(\d+))?[eE]([+-]?\d+)$/);
  if (exponentMatch === null) {
    throw new InvariantViolationError('Could not parse exponential number notation.');
  }

  const sign = exponentMatch[1] ?? '';
  const integerPart = exponentMatch[2] ?? '0';
  const fractionalPart = exponentMatch[3] ?? '';
  const exponentPart = exponentMatch[4];
  if (exponentPart === undefined) {
    throw new InvariantViolationError('Missing exponent in exponential number notation.');
  }

  const exponent = Number(exponentPart);
  const digits = `${integerPart}${fractionalPart}`;
  const decimalIndex = integerPart.length;
  const shiftedIndex = decimalIndex + exponent;

  if (shiftedIndex <= 0) {
    const zeros = '0'.repeat(-shiftedIndex);
    return `${sign}0.${zeros}${stripLeadingZeros(digits)}`;
  }

  if (shiftedIndex >= digits.length) {
    const zeros = '0'.repeat(shiftedIndex - digits.length);
    return `${sign}${stripLeadingZeros(digits)}${zeros}`;
  }

  const whole = stripLeadingZeros(digits.slice(0, shiftedIndex));
  const fraction = digits.slice(shiftedIndex);
  return `${sign}${whole}.${fraction}`;
}

function toPlainIntegerString(input: number): string {
  const asPlain = toPlainNumberString(input);
  const [whole] = asPlain.split('.');
  if (whole === undefined || whole.length === 0) {
    return '0';
  }
  return whole === '-0' ? '0' : whole;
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
  const sign = roundedInteger < 0 ? '-' : '';
  const absoluteDigits = toPlainIntegerString(absNumber(roundedInteger));

  if (decimals === 0) {
    return normalizeNegativeZero(`${sign}${absoluteDigits}`);
  }

  const padded = absoluteDigits.padStart(decimals + 1, '0');
  const splitIndex = padded.length - decimals;
  const whole = padded.slice(0, splitIndex);
  const fraction = padded.slice(splitIndex);
  return normalizeNegativeZero(`${sign}${whole}.${fraction}`);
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
  return normalizeNegativeZero(toPlainIntegerString(rounded));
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
  // Preserve the existing conversion for ordinary finite operands.
  if (Number.isFinite(numerator) && Number.isFinite(denominator)) {
    const numeric = numerator / denominator;
    assertFinitePositive(numeric, 'Ratio value');
    return numeric;
  }
  // Round the positive rational directly onto the binary64 lattice. Converting
  // huge operands separately would produce Infinity/Infinity or a false zero.
  const n = value.num, d = value.den;
  if (n <= 0n) throw new InvariantViolationError('Ratio value must be positive.');
  let exponent = n.toString(2).length - d.toString(2).length;
  if (exponent > 1024 || exponent < -1075)
    throw new InvariantViolationError('Ratio value is outside numerical range.');
  if (exponent >= 0 ? n < (d << BigInt(exponent)) : (n << BigInt(-exponent)) < d) exponent--;
  if (exponent > 1023 || exponent < -1075)
    throw new InvariantViolationError('Ratio value is outside numerical range.');
  const shift = Math.max(-971, Math.min(1074, 52 - exponent));
  const scaledN = shift >= 0 ? n << BigInt(shift) : n;
  const scaledD = shift < 0 ? d << BigInt(-shift) : d;
  let q = scaledN / scaledD;
  const twiceRemainder = 2n * (scaledN % scaledD);
  if (twiceRemainder > scaledD || (twiceRemainder === scaledD && q % 2n !== 0n)) q++;
  const numeric = Number(q) * 2 ** (-shift);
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
