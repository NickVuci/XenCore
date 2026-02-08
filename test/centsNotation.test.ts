import { describe, expect, it } from 'vitest';

import { parseCents } from '../src/notations/cents';

describe('notations/cents parseCents', () => {
  it('parses "100c" into an ApproxRatio', () => {
    const parsed = parseCents('100c');

    expect(parsed.kind).toBe('ApproxRatio');
    expect(parsed.value).toBe('100');
    expect(parsed.meta.source).toBe('cents');
  });

  it('parses trimmed negative decimals', () => {
    const parsed = parseCents('  -50.25c  ');

    expect(parsed.value).toBe('-50.25');
  });

  it('preserves trailing zeros', () => {
    const parsed = parseCents('100.00c');

    expect(parsed.value).toBe('100.00');
  });

  it('rejects missing cents suffix', () => {
    expect(() => parseCents('100')).toThrow();
  });

  it('rejects invalid prefix ordering', () => {
    expect(() => parseCents('c100')).toThrow();
  });

  it('rejects scientific notation', () => {
    expect(() => parseCents('1e3c')).toThrow();
  });

  it('rejects multiple decimals', () => {
    expect(() => parseCents('1.2.3c')).toThrow();
  });

  it('rejects empty numeric part', () => {
    expect(() => parseCents('c')).toThrow();
  });
});
