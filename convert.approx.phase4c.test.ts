import { describe, expect, it } from 'vitest';

import { BigRational } from './src/core/bigRational';
import { ApproxRatio } from './src/core/types';
import { compareApproxRatios } from './src/convert/approx/compare';
import { fitNearestEdStep } from './src/convert/approx/edFit';
import { fitRationalApproximation } from './src/convert/approx/rationalFit';

const fixed6 = {
  precision: { kind: 'fixed', decimals: 6 } as const,
  rounding: 'halfEven' as const,
};

describe('convert/approx phase 4C tools', () => {
  it('fits nearest ED step explicitly and reports signed cents error', () => {
    const fit = fitNearestEdStep(BigRational.from(3n, 2n), {
      divisions: 12n,
      period: BigRational.from(2n, 1n),
      format: fixed6,
    });

    expect(fit.steps).toBe(7n);
    expect(fit.fittedEdStep.kind).toBe('edStep');
    expect(fit.fittedRatio.kind).toBe('ApproxRatio');
    expect(fit.centsError.value.startsWith('-1.955')).toBe(true);
  });

  it('fits constrained rational approximations', () => {
    const target: ApproxRatio = {
      kind: 'ApproxRatio',
      value: '1.4983',
      meta: { source: 'decimalRatio' },
    };

    const fit = fitRationalApproximation(
      target,
      {
        maxDenominator: 16n,
      },
      fixed6,
    );

    expect(fit.kind).toBe('rationalFit');
    expect(fit.candidate.eq(BigRational.from(3n, 2n))).toBe(true);
    expect(fit.absoluteError.kind).toBe('ApproxRatio');
  });

  it('compares approximate values under absolute and relative tolerance', () => {
    const a: ApproxRatio = {
      kind: 'ApproxRatio',
      value: '1.5000',
      meta: { source: 'decimalRatio' },
    };
    const b: ApproxRatio = {
      kind: 'ApproxRatio',
      value: '1.4992',
      meta: { source: 'decimalRatio' },
    };

    const absolute = compareApproxRatios(a, b, {
      tolerance: { kind: 'abs', value: '0.001' },
    });
    const relative = compareApproxRatios(a, b, {
      tolerance: { kind: 'rel', value: '0.001' },
    });

    expect(absolute.withinTolerance).toBe(true);
    expect(relative.withinTolerance).toBe(true);
  });

  it('rejects comparisons across mismatched source units', () => {
    const decimal: ApproxRatio = {
      kind: 'ApproxRatio',
      value: '2.0',
      meta: { source: 'decimalRatio' },
    };
    const cents: ApproxRatio = {
      kind: 'ApproxRatio',
      value: '1200',
      meta: { source: 'cents' },
    };

    expect(() =>
      compareApproxRatios(decimal, cents, {
        tolerance: { kind: 'abs', value: '0.1' },
      }),
    ).toThrow();
  });

  it('rejects invalid approximation constraints', () => {
    const target: ApproxRatio = {
      kind: 'ApproxRatio',
      value: '1.5',
      meta: { source: 'decimalRatio' },
    };

    expect(() =>
      fitNearestEdStep(BigRational.from(3n, 2n), {
        divisions: 0n,
        period: BigRational.from(2n, 1n),
        format: fixed6,
      }),
    ).toThrow();

    expect(() =>
      fitRationalApproximation(
        target,
        {
          maxDenominator: 0n,
        },
        fixed6,
      ),
    ).toThrow();
  });
});
