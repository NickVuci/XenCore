import { BigRational } from './bigRational';
import { InvariantViolationError } from './errors';

/**
 * Ordering modes for exact interval set canonicalization.
 */
export type ExactIntervalOrder = 'structural' | 'numeric';

/**
 * Returns the canonical structural key for a positive exact interval.
 */
export function intervalStructuralKey(interval: BigRational): string {
  if (interval.num <= 0n) {
    throw new InvariantViolationError(
      'Exact interval sets are defined only for strictly positive intervals.',
    );
  }

  return `${interval.num.toString()}/${interval.den.toString()}`;
}

function compareStructural(a: BigRational, b: BigRational): number {
  if (a.num < b.num) {
    return -1;
  }
  if (a.num > b.num) {
    return 1;
  }
  if (a.den < b.den) {
    return -1;
  }
  if (a.den > b.den) {
    return 1;
  }
  return 0;
}

function compareNumeric(a: BigRational, b: BigRational): number {
  return a.cmp(b);
}

/**
 * Deduplicates and orders positive exact intervals deterministically.
 */
export function canonicalizeExactIntervalSet(
  intervals: readonly BigRational[],
  order: ExactIntervalOrder = 'structural',
): readonly BigRational[] {
  const dedup = new Map<string, BigRational>();

  for (const interval of intervals) {
    if (interval.num <= 0n) {
      throw new InvariantViolationError(
        'Exact interval sets are defined only for strictly positive intervals.',
      );
    }

    // Normalize to canonical reduced form before keying.
    const canonical = BigRational.from(interval.num, interval.den);
    const key = intervalStructuralKey(canonical);
    if (!dedup.has(key)) {
      dedup.set(key, canonical);
    }
  }

  const normalized = [...dedup.values()];
  normalized.sort((a, b) => {
    if (order === 'numeric') {
      return compareNumeric(a, b);
    }
    return compareStructural(a, b);
  });

  return normalized;
}
