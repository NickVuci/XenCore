import { BigRational } from '../../core/bigRational';
import { InvariantViolationError } from '../../core/errors';
import { SymbolicScale } from '../types';
import { buildExactScaleStepPattern, countStepSizes } from '../pattern/stepPattern';

export interface ScalesAnalyzeMv3Spec {}

export type Mv3Label = 'L' | 'm' | 's';

export interface Mv3StepClass {
  label: Mv3Label;
  size: BigRational;
  count: bigint;
}

export interface Mv3Analysis {
  isMv3: boolean;
  distinctStepClassCount: number;
  stepCount: bigint;
  classes: readonly Mv3StepClass[];
}

export function analyzeMv3(scale: SymbolicScale): Mv3Analysis {
  const pattern = buildExactScaleStepPattern(scale);
  const counts = countStepSizes(pattern);
  const classCount = counts.size;
  const stepCount = BigInt(pattern.cyclicSteps.length);

  if (classCount !== 3) {
    return {
      isMv3: false,
      distinctStepClassCount: classCount,
      stepCount,
      classes: [],
    };
  }

  const labels: readonly Mv3Label[] = ['L', 'm', 's'];
  const classes: Mv3StepClass[] = [];

  for (let index = 0; index < labels.length; index += 1) {
    const label = labels[index];
    if (label === undefined) {
      throw new InvariantViolationError('MV3 analysis failed to resolve an MV3 label.');
    }
    const size = pattern.distinctStepSizesDesc[index];
    if (size === undefined) {
      throw new InvariantViolationError('MV3 analysis failed to resolve all three step classes.');
    }

    const count = counts.get(size.toFractionString());
    if (count === undefined) {
      throw new InvariantViolationError('MV3 analysis failed to resolve a step-class count.');
    }

    classes.push({
      label,
      size,
      count,
    });
  }

  return {
    isMv3: true,
    distinctStepClassCount: classCount,
    stepCount,
    classes,
  };
}

export function isMv3(scale: SymbolicScale): boolean {
  return analyzeMv3(scale).isMv3;
}
