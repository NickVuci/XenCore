import { PrimeBasis, createPrimeBasis } from '../basis/basis';
import { BigRational } from '../core/bigRational';
import { InvariantViolationError } from '../core/errors';
import {
  isInPrimeSubgroup,
  oddLimitOfBigRational,
  primeLimitOfBigRational,
} from './classify';
import { JiSetOrder, canonicalizeJiIntervalSet } from './sets';

/**
 * Constraint bundle for exact JI interval generation.
 */
export interface JiGenerationConstraints {
  searchMaxNumerator: bigint;
  searchMaxDenominator: bigint;
  maxNumerator?: bigint;
  maxDenominator?: bigint;
  maxOddLimit?: bigint;
  maxPrimeLimit?: bigint;
  subgroup?: PrimeBasis;
  order?: JiSetOrder;
}

function assertPositiveBound(name: string, value: bigint): void {
  if (value <= 0n) {
    throw new InvariantViolationError(`${name} must be a strictly positive integer.`);
  }
}

function canonicalSubgroupOrUndefined(
  subgroup: PrimeBasis | undefined,
): PrimeBasis | undefined {
  if (subgroup === undefined) {
    return undefined;
  }
  return createPrimeBasis(subgroup.primes);
}

function passesConstraints(
  interval: BigRational,
  constraints: JiGenerationConstraints,
  subgroup: PrimeBasis | undefined,
): boolean {
  if (constraints.maxNumerator !== undefined && interval.num > constraints.maxNumerator) {
    return false;
  }
  if (constraints.maxDenominator !== undefined && interval.den > constraints.maxDenominator) {
    return false;
  }
  if (constraints.maxOddLimit !== undefined) {
    if (oddLimitOfBigRational(interval) > constraints.maxOddLimit) {
      return false;
    }
  }
  if (constraints.maxPrimeLimit !== undefined) {
    if (primeLimitOfBigRational(interval) > constraints.maxPrimeLimit) {
      return false;
    }
  }
  if (subgroup !== undefined && !isInPrimeSubgroup(interval, subgroup)) {
    return false;
  }
  return true;
}

/**
 * Generates canonical exact JI intervals under inclusive constraints.
 * Constraints are evaluated after canonical ratio reduction.
 */
export function generateJiIntervals(
  constraints: JiGenerationConstraints,
): readonly BigRational[] {
  assertPositiveBound('searchMaxNumerator', constraints.searchMaxNumerator);
  assertPositiveBound('searchMaxDenominator', constraints.searchMaxDenominator);

  if (constraints.maxNumerator !== undefined) {
    assertPositiveBound('maxNumerator', constraints.maxNumerator);
  }
  if (constraints.maxDenominator !== undefined) {
    assertPositiveBound('maxDenominator', constraints.maxDenominator);
  }
  if (constraints.maxOddLimit !== undefined) {
    assertPositiveBound('maxOddLimit', constraints.maxOddLimit);
  }
  if (constraints.maxPrimeLimit !== undefined) {
    assertPositiveBound('maxPrimeLimit', constraints.maxPrimeLimit);
  }

  const subgroup = canonicalSubgroupOrUndefined(constraints.subgroup);
  const candidates: BigRational[] = [];

  for (let num = 1n; num <= constraints.searchMaxNumerator; num += 1n) {
    for (let den = 1n; den <= constraints.searchMaxDenominator; den += 1n) {
      // Canonical reduction occurs before all constraint checks.
      const reduced = BigRational.from(num, den);
      if (passesConstraints(reduced, constraints, subgroup)) {
        candidates.push(reduced);
      }
    }
  }

  return canonicalizeJiIntervalSet(candidates, constraints.order ?? 'structural');
}
