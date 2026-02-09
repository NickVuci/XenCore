import {
  canonicalizeExactIntervalSet,
  ExactIntervalOrder,
  intervalStructuralKey,
} from '../core/intervalSet';
import { BigRational } from '../core/bigRational';

/**
 * Ordering modes for exact JI set canonicalization.
 */
export type JiSetOrder = ExactIntervalOrder;

/**
 * Canonicalizes exact JI intervals via deterministic dedup and ordering.
 */
export function canonicalizeJiIntervalSet(
  intervals: readonly BigRational[],
  order: JiSetOrder = 'structural',
): readonly BigRational[] {
  return canonicalizeExactIntervalSet(intervals, order);
}

/**
 * Returns structural key for exact JI interval canonical identity.
 */
export function jiIntervalStructuralKey(interval: BigRational): string {
  return intervalStructuralKey(interval);
}
