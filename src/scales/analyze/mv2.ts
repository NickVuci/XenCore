import { BigRational } from '../../core/bigRational';
import { InvariantViolationError } from '../../core/errors';
import { SymbolicScale } from '../types';
import {
  buildExactScaleStepPattern,
  countStepSizes,
  formatCanonicalMv2Notation,
} from '../pattern/stepPattern';

export interface ScalesAnalyzeMv2Spec {}

export interface Mv2Analysis {
  isMv2: boolean;
  isMos: boolean;
  distinctStepClassCount: number;
  stepCount: bigint;
  isDegenerateEqualStep: boolean;
  notation: string | null;
  largeStep: BigRational | null;
  smallStep: BigRational | null;
  largeCount: bigint | null;
  smallCount: bigint | null;
}

function requireStepCount(
  counts: Map<string, bigint>,
  step: BigRational,
  label: 'large' | 'small',
): bigint {
  const count = counts.get(step.toFractionString());
  if (count === undefined) {
    throw new InvariantViolationError(`MV2 analysis failed to resolve ${label} step count.`);
  }
  return count;
}

export function analyzeMv2(scale: SymbolicScale): Mv2Analysis {
  const pattern = buildExactScaleStepPattern(scale);
  const counts = countStepSizes(pattern);
  const classCount = counts.size;

  if (classCount < 1) {
    throw new InvariantViolationError('MV2 analysis requires at least one step class.');
  }

  const stepCount = BigInt(pattern.cyclicSteps.length);

  if (classCount === 1) {
    const largeStep = pattern.distinctStepSizesDesc[0];
    if (largeStep === undefined) {
      throw new InvariantViolationError('MV2 analysis failed to resolve the degenerate step class.');
    }

    const largeCount = requireStepCount(counts, largeStep, 'large');
    return {
      isMv2: true,
      isMos: true,
      distinctStepClassCount: classCount,
      stepCount,
      isDegenerateEqualStep: true,
      notation: formatCanonicalMv2Notation(largeCount, 0n),
      largeStep,
      smallStep: null,
      largeCount,
      smallCount: 0n,
    };
  }

  if (classCount === 2) {
    const largeStep = pattern.distinctStepSizesDesc[0];
    const smallStep = pattern.distinctStepSizesDesc[1];
    if (largeStep === undefined || smallStep === undefined) {
      throw new InvariantViolationError('MV2 analysis failed to resolve both step classes.');
    }

    const largeCount = requireStepCount(counts, largeStep, 'large');
    const smallCount = requireStepCount(counts, smallStep, 'small');
    return {
      isMv2: true,
      isMos: true,
      distinctStepClassCount: classCount,
      stepCount,
      isDegenerateEqualStep: false,
      notation: formatCanonicalMv2Notation(largeCount, smallCount),
      largeStep,
      smallStep,
      largeCount,
      smallCount,
    };
  }

  return {
    isMv2: false,
    isMos: false,
    distinctStepClassCount: classCount,
    stepCount,
    isDegenerateEqualStep: false,
    notation: null,
    largeStep: null,
    smallStep: null,
    largeCount: null,
    smallCount: null,
  };
}

export function isMv2(scale: SymbolicScale): boolean {
  return analyzeMv2(scale).isMv2;
}
