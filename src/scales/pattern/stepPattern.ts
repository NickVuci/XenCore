import { BigRational } from '../../core/bigRational';
import { InvariantViolationError } from '../../core/errors';
import { evaluateIntervalExprExactly } from '../../convert/exact/predicates';
import { SymbolicScale } from '../types';

export interface ScalesPatternStepPatternSpec {}

export interface ScaleStep {
  index: bigint;
  size: BigRational;
}

export interface ExactScaleStepPattern {
  period: BigRational;
  membersAscending: readonly BigRational[];
  cyclicSteps: readonly ScaleStep[];
  distinctStepSizesDesc: readonly BigRational[];
}

function compareBigRationalAscending(a: BigRational, b: BigRational): -1 | 0 | 1 {
  const order = a.cmp(b);
  if (order !== 0) {
    return order;
  }

  const left = a.toFractionString();
  const right = b.toFractionString();
  if (left < right) {
    return -1;
  }
  if (left > right) {
    return 1;
  }
  return 0;
}

function compareBigRationalDescending(a: BigRational, b: BigRational): -1 | 0 | 1 {
  const order = b.cmp(a);
  if (order !== 0) {
    return order;
  }

  const left = a.toFractionString();
  const right = b.toFractionString();
  if (left < right) {
    return -1;
  }
  if (left > right) {
    return 1;
  }
  return 0;
}

function normalizeScaleMembersExact(scale: SymbolicScale): readonly BigRational[] {
  if (scale.members.length < 1) {
    throw new InvariantViolationError('Scale step-pattern analysis requires at least one member.');
  }

  const dedup = new Map<string, BigRational>();
  for (const member of scale.members) {
    const ratio = evaluateIntervalExprExactly(member);
    dedup.set(ratio.toFractionString(), ratio);
  }

  const members = [...dedup.values()];
  if (members.length < 1) {
    throw new InvariantViolationError('Scale step-pattern analysis produced no exact members.');
  }

  members.sort((left, right) => compareBigRationalAscending(left, right));
  return members;
}

export function buildExactScaleStepPattern(scale: SymbolicScale): ExactScaleStepPattern {
  const period = evaluateIntervalExprExactly(scale.periodClass.period);
  if (period.cmp(BigRational.from(1n, 1n)) <= 0) {
    throw new InvariantViolationError(
      'Scale step-pattern analysis requires a period strictly greater than 1/1.',
    );
  }

  const membersAscending = normalizeScaleMembersExact(scale);
  const cyclicSteps: ScaleStep[] = [];

  for (let index = 0; index < membersAscending.length; index += 1) {
    const left = membersAscending[index];
    if (left === undefined) {
      throw new InvariantViolationError('Scale step-pattern analysis encountered an undefined member.');
    }

    let stepSize: BigRational;
    if (index + 1 < membersAscending.length) {
      const right = membersAscending[index + 1];
      if (right === undefined) {
        throw new InvariantViolationError(
          'Scale step-pattern analysis encountered an undefined adjacent member.',
        );
      }
      stepSize = right.div(left);
    } else {
      stepSize = period.mul(membersAscending[0]!).div(left);
    }

    cyclicSteps.push({
      index: BigInt(index),
      size: stepSize,
    });
  }

  const distinct = new Map<string, BigRational>();
  for (const step of cyclicSteps) {
    distinct.set(step.size.toFractionString(), step.size);
  }

  const distinctStepSizesDesc = [...distinct.values()].sort((left, right) =>
    compareBigRationalDescending(left, right),
  );

  return {
    period,
    membersAscending,
    cyclicSteps,
    distinctStepSizesDesc,
  };
}

export function countStepSizes(pattern: ExactScaleStepPattern): Map<string, bigint> {
  const counts = new Map<string, bigint>();

  for (const stepSize of pattern.distinctStepSizesDesc) {
    counts.set(stepSize.toFractionString(), 0n);
  }

  for (const step of pattern.cyclicSteps) {
    const key = step.size.toFractionString();
    const current = counts.get(key) ?? 0n;
    counts.set(key, current + 1n);
  }

  return counts;
}

export function formatCanonicalMv2Notation(largeCount: bigint, smallCount: bigint): string {
  if (largeCount < 0n || smallCount < 0n) {
    throw new InvariantViolationError('MV2 notation counts must be >= 0.');
  }
  if (largeCount === 0n && smallCount === 0n) {
    throw new InvariantViolationError(
      'MV2 notation requires at least one non-zero step count.',
    );
  }

  return `${largeCount.toString()}L ${smallCount.toString()}s`;
}
