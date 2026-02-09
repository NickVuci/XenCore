import { createPrimeBasis, hasPrimeInBasis, PrimeBasis } from '../basis/basis';
import { factorInteger } from '../basis/factor';
import { exactComplexityOfBigRational } from '../complexity/exact';
import { ExactIntervalComplexity } from '../complexity/types';
import { BigRational } from '../core/bigRational';
import { InvariantViolationError } from '../core/errors';

function removeFactorsOfTwo(n: bigint): bigint {
  while (n % 2n === 0n) {
    n /= 2n;
  }
  return n;
}

/**
 * Returns odd limit for a strictly positive exact interval.
 */
export function oddLimitOfBigRational(x: BigRational): bigint {
  if (x.num <= 0n) {
    throw new InvariantViolationError(
      'Odd limit is defined only for strictly positive intervals.',
    );
  }

  const absNum = x.num < 0n ? -x.num : x.num;
  const absDen = x.den < 0n ? -x.den : x.den;

  const oddNum = removeFactorsOfTwo(absNum);
  const oddDen = removeFactorsOfTwo(absDen);

  return oddNum >= oddDen ? oddNum : oddDen;
}

function ensurePositiveInterval(x: BigRational): void {
  if (x.num <= 0n) {
    throw new InvariantViolationError(
      'Classification is defined only for strictly positive intervals.',
    );
  }
}

function primesUsedByRatio(x: BigRational): readonly bigint[] {
  const numeratorFactors = factorInteger(x.num);
  const denominatorFactors = factorInteger(x.den);
  const primeSet = new Set<bigint>();

  for (const factor of numeratorFactors.factors) {
    primeSet.add(factor.prime);
  }
  for (const factor of denominatorFactors.factors) {
    primeSet.add(factor.prime);
  }

  return [...primeSet].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

/**
 * Returns prime limit for a strictly positive exact interval.
 */
export function primeLimitOfBigRational(x: BigRational): bigint {
  ensurePositiveInterval(x);
  const usedPrimes = primesUsedByRatio(x);
  if (usedPrimes.length === 0) {
    return 1n;
  }

  const largest = usedPrimes[usedPrimes.length - 1];
  if (largest === undefined) {
    throw new InvariantViolationError('Prime limit calculation failed.');
  }
  return largest;
}

/**
 * Strict subgroup membership predicate for strictly positive exact intervals.
 */
export function isInPrimeSubgroup(
  x: BigRational,
  subgroup: PrimeBasis,
): boolean {
  ensurePositiveInterval(x);
  const canonicalSubgroup = createPrimeBasis(subgroup.primes);
  const usedPrimes = primesUsedByRatio(x);

  for (const prime of usedPrimes) {
    if (!hasPrimeInBasis(canonicalSubgroup, prime)) {
      return false;
    }
  }

  return true;
}

/**
 * Unified exact classification payload for a JI interval.
 */
export interface JiIntervalClassification {
  oddLimit: bigint;
  primeLimit: bigint;
  complexity: ExactIntervalComplexity;
}

/**
 * Unified exact classification payload with subgroup membership result.
 */
export interface JiIntervalClassificationInSubgroup
  extends JiIntervalClassification {
  inSubgroup: boolean;
}

/**
 * Classifies a strictly positive exact interval by odd/prime/complexity metrics.
 */
export function classifyJiInterval(
  x: BigRational,
): JiIntervalClassification {
  ensurePositiveInterval(x);

  return {
    oddLimit: oddLimitOfBigRational(x),
    primeLimit: primeLimitOfBigRational(x),
    complexity: exactComplexityOfBigRational(x),
  };
}

/**
 * Classifies a strictly positive exact interval and evaluates subgroup membership.
 */
export function classifyJiIntervalInSubgroup(
  x: BigRational,
  subgroup: PrimeBasis,
): JiIntervalClassificationInSubgroup {
  const base = classifyJiInterval(x);
  return {
    ...base,
    inSubgroup: isInPrimeSubgroup(x, subgroup),
  };
}
