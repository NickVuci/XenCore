import { describe, expect, it } from 'vitest';

import type { ApproxRatio } from '../src/core/types';

describe('core/types ApproxRatio', () => {
  it('preserves cents-sourced fields', () => {
    const centsApprox: ApproxRatio = {
      kind: 'ApproxRatio',
      value: '1.4983070769',
      meta: {
        source: 'cents',
        precision: { kind: 'fixed', decimals: 8 },
        rounding: 'halfEven',
        original: '702.0c',
        note: 'parsed from cents notation',
      },
    };

    expect(centsApprox.kind).toBe('ApproxRatio');
    expect(centsApprox.value).toBe('1.4983070769');
    expect(centsApprox.meta.source).toBe('cents');
  });

  it('preserves decimal-ratio-sourced fields', () => {
    const decimalRatioApprox: ApproxRatio = {
      kind: 'ApproxRatio',
      value: '1.6180339887',
      meta: {
        source: 'decimalRatio',
        precision: { kind: 'sig', digits: 11 },
        rounding: 'halfUp',
        original: '1.6180339887',
      },
    };

    expect(decimalRatioApprox.kind).toBe('ApproxRatio');
    expect(decimalRatioApprox.value).toBe('1.6180339887');
    expect(decimalRatioApprox.meta.source).toBe('decimalRatio');
  });
});
