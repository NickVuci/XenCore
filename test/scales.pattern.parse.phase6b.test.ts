import { describe, expect, it } from 'vitest';

import { InvariantViolationError } from '../src/core/errors';
import { parseMv2Notation } from '../src/scales/pattern/parse';

describe('scales/pattern/parse phase 6B', () => {
  it('parses MV2 notation and canonicalizes order, case, and spacing', () => {
    const parsed = parseMv2Notation('  2s   5l  ');

    expect(parsed.canonical).toBe('5L 2s');
    expect(parsed.largeCount).toBe(5n);
    expect(parsed.smallCount).toBe(2n);
  });

  it('rejects malformed MV2 notation inputs', () => {
    const invalid = ['5L', '5L 2s 1x', '5L 2L', '5L -2s', '5L 2x', '5.5L 2s', '0L 0s'];

    for (const sample of invalid) {
      expect(() => parseMv2Notation(sample)).toThrow(InvariantViolationError);
    }
  });
});
