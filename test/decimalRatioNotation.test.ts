import { describe, expect, it } from 'vitest';

import { InvariantViolationError } from '../src/core/errors';
import { parseDecimalRatio } from '../src/notations/decimalRatio';

describe('notations/decimalRatio parseDecimalRatio', () => {
  it('parses "1.5" into an ApproxRatio', () => {
    const parsed = parseDecimalRatio('1.5');

    expect(parsed.kind).toBe('ApproxRatio');
    expect(parsed.value).toBe('1.5');
    expect(parsed.meta.source).toBe('decimalRatio');
  });

  it('preserves trailing zeros', () => {
    const parsed = parseDecimalRatio('2.00');

    expect(parsed.value).toBe('2.00');
  });

  it('parses trimmed decimals', () => {
    const parsed = parseDecimalRatio('  0.999  ');

    expect(parsed.value).toBe('0.999');
  });

  it('rejects scientific notation', () => {
    expect(() => parseDecimalRatio('1e3')).toThrow();
  });

  it('rejects multiple decimals', () => {
    expect(() => parseDecimalRatio('1.2.3')).toThrow();
  });

  it('rejects empty input', () => {
    expect(() => parseDecimalRatio('')).toThrow();
    expect(() => parseDecimalRatio('   ')).toThrow();
  });

  // Policy: ratios must be strictly positive, so <= 0 is invalid.
  it('rejects zero with invariant error', () => {
    expect(() => parseDecimalRatio('0')).toThrow(InvariantViolationError);
  });

  it('rejects negative values with invariant error', () => {
    expect(() => parseDecimalRatio('-1.0')).toThrow(InvariantViolationError);
  });
});
