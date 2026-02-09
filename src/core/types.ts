import { BigRational } from './bigRational';
import { InvariantViolationError } from './errors';

export interface CoreTypesSpec {}

export type ApproxSource = 'cents' | 'decimalRatio' | 'other';

export interface ApproxMeta {
  source: ApproxSource;
  precision?: import('../convert/types').PrecisionSpec;
  rounding?: import('../convert/types').RoundingMode;
  /** Optional original input string as provided by user. */
  original?: string;
  /** Optional short provenance note. */
  note?: string;
}

/**
 * ApproxRatio is NOT exact; it must never be treated as exact rational.
 * value must be stored as a decimal string to avoid JS float nondeterminism.
 * This type is a container for universal/evaluated results and parsed universal
 * notations; it does not imply any conversion has been performed.
 */
export interface ApproxRatio {
  kind: 'ApproxRatio';
  /**
   * Decimal string representing a frequency ratio (f2/f1) OR a derived value.
   */
  value: string;
  meta: ApproxMeta;
}

export interface RationalIntervalExpr {
  kind: 'rational';
  value: BigRational;
}

export interface EdStepIntervalExpr {
  kind: 'edStep';
  steps: bigint;
  divisions: bigint;
  period: BigRational;
}

export interface MulIntervalExpr {
  kind: 'mul';
  factors: readonly IntervalExpr[];
}

export interface PowIntervalExpr {
  kind: 'pow';
  base: IntervalExpr;
  exponent: bigint;
}

export type IntervalExpr =
  | RationalIntervalExpr
  | EdStepIntervalExpr
  | MulIntervalExpr
  | PowIntervalExpr;

function isPositiveRational(value: BigRational): boolean {
  return value.num > 0n;
}

function isNonUnisonPeriod(value: BigRational): boolean {
  return value.num !== value.den;
}

export function makeRationalExpr(value: BigRational): RationalIntervalExpr {
  if (!isPositiveRational(value)) {
    throw new InvariantViolationError(
      'Symbolic rational interval expressions must be strictly positive.',
    );
  }

  return {
    kind: 'rational',
    value,
  };
}

export function makeEdStepExpr(
  steps: bigint,
  divisions: bigint,
  period: BigRational,
): EdStepIntervalExpr {
  if (divisions < 1n) {
    throw new InvariantViolationError(
      'ED-step symbolic expressions require divisions >= 1.',
    );
  }
  if (!isPositiveRational(period)) {
    throw new InvariantViolationError(
      'ED-step symbolic expressions require a strictly positive period.',
    );
  }
  if (!isNonUnisonPeriod(period)) {
    throw new InvariantViolationError(
      'ED-step symbolic expressions require a non-unison period (not 1/1).',
    );
  }

  return {
    kind: 'edStep',
    steps,
    divisions,
    period,
  };
}

export function makeMulExpr(factors: readonly IntervalExpr[]): MulIntervalExpr {
  if (factors.length < 1) {
    throw new InvariantViolationError(
      'Multiplicative symbolic expressions require at least one factor.',
    );
  }

  return {
    kind: 'mul',
    factors: [...factors],
  };
}

export function makePowExpr(base: IntervalExpr, exponent: bigint): PowIntervalExpr {
  if (exponent === 0n) {
    throw new InvariantViolationError(
      'Power symbolic expressions require a non-zero exponent.',
    );
  }

  return {
    kind: 'pow',
    base,
    exponent,
  };
}

export function isIntervalExpr(value: unknown): value is IntervalExpr {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const raw = value as { kind?: unknown };
  if (typeof raw.kind !== 'string') {
    return false;
  }

  if (raw.kind === 'rational') {
    const rationalValue = (value as { value?: unknown }).value;
    return rationalValue instanceof BigRational && isPositiveRational(rationalValue);
  }

  if (raw.kind === 'edStep') {
    const candidate = value as {
      steps?: unknown;
      divisions?: unknown;
      period?: unknown;
    };

    return (
      typeof candidate.steps === 'bigint' &&
      typeof candidate.divisions === 'bigint' &&
      candidate.divisions >= 1n &&
      candidate.period instanceof BigRational &&
      isPositiveRational(candidate.period) &&
      isNonUnisonPeriod(candidate.period)
    );
  }

  if (raw.kind === 'mul') {
    const candidate = value as { factors?: unknown };
    if (!Array.isArray(candidate.factors) || candidate.factors.length < 1) {
      return false;
    }
    return candidate.factors.every((factor) => isIntervalExpr(factor));
  }

  if (raw.kind === 'pow') {
    const candidate = value as { base?: unknown; exponent?: unknown };
    return (
      typeof candidate.exponent === 'bigint' &&
      candidate.exponent !== 0n &&
      isIntervalExpr(candidate.base)
    );
  }

  return false;
}
