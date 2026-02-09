import { describe, expect, it } from 'vitest';

import { BigRational } from './src/core/bigRational';
import { makeEdStepExpr } from './src/core/types';
import { evaluateToCents } from './src/convert/universal/cents';
import { evaluateToDecimalRatio } from './src/convert/universal/decimalRatio';

describe('convert/universal phase 4B evaluation', () => {
  it('emits decimal-ratio output with explicit precision and rounding', () => {
    const halfUp = evaluateToDecimalRatio(BigRational.from(123456n, 100000n), {
      precision: { kind: 'fixed', decimals: 3 },
      rounding: 'halfUp',
    });
    const floor = evaluateToDecimalRatio(BigRational.from(123456n, 100000n), {
      precision: { kind: 'fixed', decimals: 3 },
      rounding: 'floor',
    });

    expect(halfUp.value).toBe('1.235');
    expect(floor.value).toBe('1.234');
    expect(halfUp.meta.source).toBe('decimalRatio');
  });

  it('evaluates to cents deterministically for identical inputs/options', () => {
    const options = {
      precision: { kind: 'fixed', decimals: 3 } as const,
      rounding: 'halfEven' as const,
    };

    const a = evaluateToCents(BigRational.from(3n, 2n), options);
    const b = evaluateToCents(BigRational.from(3n, 2n), options);

    expect(a.value).toBe('701.955');
    expect(a.value).toBe(b.value);
    expect(a.meta.source).toBe('cents');
  });

  it('evaluates non-exact ED-step inputs only through universal approximate path', () => {
    const expr = makeEdStepExpr(7n, 12n, BigRational.from(2n, 1n));
    const decimal = evaluateToDecimalRatio(expr, {
      precision: { kind: 'fixed', decimals: 6 },
      rounding: 'halfEven',
    });

    expect(decimal.kind).toBe('ApproxRatio');
    expect(decimal.meta.source).toBe('decimalRatio');
    expect(decimal.value).toBe('1.498307');
  });

  it('rejects invalid precision option combinations', () => {
    expect(() =>
      evaluateToDecimalRatio(BigRational.from(3n, 2n), {
        precision: { kind: 'fixed', decimals: -1 },
        rounding: 'halfUp',
      }),
    ).toThrow();
  });

  it('renders large fixed outputs as plain decimals (no scientific notation)', () => {
    const huge = BigRational.from(10n ** 21n, 1n);
    const out = evaluateToDecimalRatio(huge, {
      precision: { kind: 'fixed', decimals: 2 },
      rounding: 'halfEven',
    });

    expect(out.value.includes('e')).toBe(false);
    expect(out.value).toBe('1000000000000000000000.00');
  });
});
