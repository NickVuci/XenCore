import {
  IntervalExpr,
  makeEdStepExpr,
  makeMulExpr,
  makePowExpr,
  makeRationalExpr,
} from './types';
import { InvariantViolationError } from './errors';

export interface CoreEqualitySpec {}

function structuralKeyFromCanonical(expr: IntervalExpr): string {
  if (expr.kind === 'rational') {
    return `r(${expr.value.num.toString()}/${expr.value.den.toString()})`;
  }

  if (expr.kind === 'edStep') {
    return `e(${expr.steps.toString()}/${expr.divisions.toString()}@${expr.period.num.toString()}/${expr.period.den.toString()})`;
  }

  if (expr.kind === 'pow') {
    return `p(${structuralKeyFromCanonical(expr.base)}^${expr.exponent.toString()})`;
  }

  return `m(${expr.factors.map((factor) => structuralKeyFromCanonical(factor)).join('*')})`;
}

function compareLexicographic(a: string, b: string): -1 | 0 | 1 {
  if (a < b) {
    return -1;
  }
  if (a > b) {
    return 1;
  }
  return 0;
}

function canonicalizeMulFactors(factors: readonly IntervalExpr[]): IntervalExpr {
  const flattened: IntervalExpr[] = [];

  for (const factor of factors) {
    const canonicalFactor = canonicalizeIntervalExpr(factor);
    if (canonicalFactor.kind === 'mul') {
      flattened.push(...canonicalFactor.factors);
      continue;
    }

    flattened.push(canonicalFactor);
  }

  const sorted = [...flattened].sort((left, right) =>
    compareLexicographic(
      structuralKeyFromCanonical(left),
      structuralKeyFromCanonical(right),
    ),
  );

  if (sorted.length === 1) {
    const single = sorted[0];
    if (single === undefined) {
      throw new InvariantViolationError(
        'Canonicalization failed to preserve multiplicative factor.',
      );
    }
    return single;
  }

  return makeMulExpr(sorted);
}

function canonicalizePow(base: IntervalExpr, exponent: bigint): IntervalExpr {
  let currentBase = canonicalizeIntervalExpr(base);
  let currentExponent = exponent;

  while (currentBase.kind === 'pow') {
    currentExponent *= currentBase.exponent;
    currentBase = currentBase.base;
  }

  return makePowExpr(currentBase, currentExponent);
}

export function canonicalizeIntervalExpr(expr: IntervalExpr): IntervalExpr {
  if (expr.kind === 'rational') {
    return makeRationalExpr(expr.value);
  }

  if (expr.kind === 'edStep') {
    return makeEdStepExpr(expr.steps, expr.divisions, expr.period);
  }

  if (expr.kind === 'mul') {
    return canonicalizeMulFactors(expr.factors);
  }

  return canonicalizePow(expr.base, expr.exponent);
}

export function intervalExprStructuralKey(expr: IntervalExpr): string {
  const canonical = canonicalizeIntervalExpr(expr);
  return structuralKeyFromCanonical(canonical);
}

export function equalIntervalExpr(a: IntervalExpr, b: IntervalExpr): boolean {
  return intervalExprStructuralKey(a) === intervalExprStructuralKey(b);
}

export function compareIntervalExprStructural(
  a: IntervalExpr,
  b: IntervalExpr,
): -1 | 0 | 1 {
  return compareLexicographic(
    intervalExprStructuralKey(a),
    intervalExprStructuralKey(b),
  );
}
