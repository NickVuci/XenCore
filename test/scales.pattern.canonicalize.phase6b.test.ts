import { describe, expect, it } from 'vitest';

import { InvariantViolationError } from '../src/core/errors';
import {
  canonicalizeMv2NotationString,
  canonicalizeMv2StepCounts,
} from '../src/scales/pattern/canonicalize';

describe('scales/pattern/canonicalize phase 6B', () => {
  it('canonicalizes notation into a stable aL bs form and is idempotent', () => {
    expect(canonicalizeMv2NotationString('2s 5L')).toBe('5L 2s');
    expect(canonicalizeMv2NotationString('5L 2s')).toBe('5L 2s');
  });

  it('validates MV2 step counts', () => {
    expect(canonicalizeMv2StepCounts({ largeCount: 5n, smallCount: 2n })).toEqual({
      largeCount: 5n,
      smallCount: 2n,
    });

    expect(() =>
      canonicalizeMv2StepCounts({ largeCount: -1n, smallCount: 2n }),
    ).toThrow(InvariantViolationError);
    expect(() =>
      canonicalizeMv2StepCounts({ largeCount: 0n, smallCount: 0n }),
    ).toThrow(InvariantViolationError);
  });
});
