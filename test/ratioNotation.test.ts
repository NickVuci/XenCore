import { describe, expect, it } from 'vitest';

import { InvariantViolationError, NonExactOperationError } from '../src/core/errors';
import { parseFraction } from '../src/notations/ratio';

describe('notations/ratio.parseFraction', () => {
  it('parses "3/2"', () => {
    expect(parseFraction('3/2').toFractionString()).toBe('3/2');
  });

  it('parses "  -3/2  "', () => {
    expect(parseFraction('  -3/2  ').toFractionString()).toBe('-3/2');
  });

  it('parses "7" as 7/1', () => {
    expect(parseFraction('7').toFractionString()).toBe('7/1');
  });

  it('parses "+7" as 7/1', () => {
    expect(parseFraction('+7').toFractionString()).toBe('7/1');
  });

  it('parses "3/-2" and normalizes sign', () => {
    expect(parseFraction('3/-2').toFractionString()).toBe('-3/2');
  });

  it('rejects decimals', () => {
    expect(() => parseFraction('1.5')).toThrow(NonExactOperationError);
  });

  it('rejects double slashes', () => {
    expect(() => parseFraction('3//2')).toThrow(NonExactOperationError);
  });

  it('rejects missing numerator or denominator', () => {
    expect(() => parseFraction('3/')).toThrow(NonExactOperationError);
    expect(() => parseFraction('/2')).toThrow(NonExactOperationError);
  });

  it('rejects scientific notation', () => {
    expect(() => parseFraction('1e3')).toThrow(NonExactOperationError);
  });

  it('rejects zero denominator', () => {
    expect(() => parseFraction('3/0')).toThrow(InvariantViolationError);
  });
});
