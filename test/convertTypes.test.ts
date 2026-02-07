import { describe, expect, it } from 'vitest';

import type {
  ApproxCompareOptions,
  PrecisionSpec,
  RoundingMode,
  ToleranceSpec,
  UniversalFormatOptions,
} from '../src/convert/types';

const roundingMode: RoundingMode = 'halfUp';
const fixedPrecision: PrecisionSpec = { kind: 'fixed', decimals: 4 };
const sigPrecision: PrecisionSpec = { kind: 'sig', digits: 6 };
const absTolerance: ToleranceSpec = { kind: 'abs', value: '0.1' };
const relTolerance: ToleranceSpec = { kind: 'rel', value: '0.001' };

const universalFormatOptions: UniversalFormatOptions = {
  precision: fixedPrecision,
  rounding: roundingMode,
};

const approxCompareOptions: ApproxCompareOptions = {
  tolerance: absTolerance,
};

const typedExamples = {
  roundingMode,
  fixedPrecision,
  sigPrecision,
  absTolerance,
  relTolerance,
  universalFormatOptions,
  approxCompareOptions,
};

describe('convert/types scaffolding', () => {
  it('provides compile-time shapes for conversion options', () => {
    expect(typedExamples.universalFormatOptions.rounding).toBe('halfUp');
  });
});
