// TODO: Define exact equal-division step conversion contracts.
export interface ConvertExactEdStepSpec {}

import { gcd } from '../../core/bigint';
import { BigRational } from '../../core/bigRational';
import { InvariantViolationError, NonExactOperationError } from '../../core/errors';
import { EdStepIntervalExpr } from '../../core/types';

function absBigInt(value: bigint): bigint {
  return value < 0n ? -value : value;
}

function powBigInt(base: bigint, exponent: bigint): bigint {
  let result = 1n;
  let currentBase = base;
  let currentExponent = exponent;

  while (currentExponent > 0n) {
    if (currentExponent % 2n === 1n) {
      result *= currentBase;
    }

    currentBase *= currentBase;
    currentExponent /= 2n;
  }

  return result;
}

function powRationalInteger(base: BigRational, exponent: bigint): BigRational {
  if (exponent === 0n) {
    return BigRational.from(1n, 1n);
  }

  let currentExponent = absBigInt(exponent);
  let currentBase = base;
  let result = BigRational.from(1n, 1n);

  while (currentExponent > 0n) {
    if (currentExponent % 2n === 1n) {
      result = result.mul(currentBase);
    }

    currentBase = currentBase.mul(currentBase);
    currentExponent /= 2n;
  }

  return exponent > 0n ? result : result.inv();
}

function integerNthRootExact(value: bigint, degree: bigint): bigint | null {
  if (degree <= 0n) {
    throw new InvariantViolationError('Root degree must be >= 1.');
  }

  if (value < 1n) {
    throw new InvariantViolationError('Root input must be >= 1.');
  }

  if (value === 1n || degree === 1n) {
    return value;
  }

  if (degree >= BigInt(value.toString(2).length)) return null;
  let low = 1n;
  let high = 1n << ((BigInt(value.toString(2).length) + degree - 1n) / degree);

  while (low <= high) {
    const mid = (low + high) / 2n;
    const powered = powBigInt(mid, degree);

    if (powered === value) {
      return mid;
    }

    if (powered < value) {
      low = mid + 1n;
    } else {
      high = mid - 1n;
    }
  }

  return null;
}

export function isEdStepExactlyConvertible(edStep: EdStepIntervalExpr): boolean {
  try {
    edStepToRationalExact(edStep);
    return true;
  } catch (error) {
    if (error instanceof NonExactOperationError || error instanceof InvariantViolationError) {
      return false;
    }
    throw error;
  }
}

export function edStepToRationalExact(edStep: EdStepIntervalExpr): BigRational {
  if (edStep.divisions < 1n) {
    throw new InvariantViolationError('ED-step conversion requires divisions >= 1.');
  }

  if (edStep.period.num <= 0n) {
    throw new InvariantViolationError('ED-step conversion requires a strictly positive period.');
  }

  const common = gcd(absBigInt(edStep.steps), edStep.divisions);
  const reducedSteps = edStep.steps / common;
  const reducedDivisions = edStep.divisions / common;

  if (reducedDivisions === 1n) {
    return powRationalInteger(edStep.period, reducedSteps);
  }

  const rootNum = integerNthRootExact(edStep.period.num, reducedDivisions);
  const rootDen = integerNthRootExact(edStep.period.den, reducedDivisions);

  if (rootNum === null || rootDen === null) {
    throw new NonExactOperationError(
      'ED-step expression is not exactly representable as a rational interval.',
    );
  }

  const root = BigRational.from(rootNum, rootDen);
  return powRationalInteger(root, reducedSteps);
}
