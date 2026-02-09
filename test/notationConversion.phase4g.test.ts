import { describe, expect, it } from 'vitest';

import { InvariantViolationError } from '../src/core/errors';
import { fitNearestEdStep } from '../src/convert/approx/edFit';
import { convertIntervalNotation } from '../src/convert/universal/notation';
import { formatNotation } from '../src/notations/format';
import { parseNotation, parseNotationAuto } from '../src/notations/parse';
import { parseFraction } from '../src/notations/ratio';

const format = {
  precision: { kind: 'fixed', decimals: 6 } as const,
  rounding: 'halfEven' as const,
};

describe('phase 4 notation bridge', () => {
  it('dispatches explicit notation parsing', () => {
    const parsed = parseNotation('3/2', 'fraction');
    expect(parsed.notation).toBe('fraction');
    if (parsed.notation !== 'fraction') {
      throw new Error('Expected parsed fraction notation.');
    }
    expect(parsed.value.toFractionString()).toBe('3/2');
  });

  it('auto-detects cents, exact fraction, and decimal ratio', () => {
    const cents = parseNotationAuto('700c');
    const fraction = parseNotationAuto('3/2');
    const decimal = parseNotationAuto('1.5');

    expect(cents.notation).toBe('cents');
    expect(fraction.notation).toBe('fraction');
    expect(decimal.notation).toBe('decimalRatio');
  });

  it('converts fraction to cents with explicit formatting', () => {
    const converted = convertIntervalNotation(
      { notation: 'fraction', value: '3/2' },
      'cents',
      { format },
    );

    expect(converted.value).toBe('701.955001c');
    expect(converted.exactness).toBe('approx');
    expect(converted.approxValue?.meta.source).toBe('cents');
  });

  it('converts cents to decimal ratio', () => {
    const converted = convertIntervalNotation(
      { notation: 'cents', value: '1200c' },
      'decimalRatio',
      { format },
    );

    expect(converted.value).toBe('2.000000');
    expect(converted.approxValue?.meta.source).toBe('decimalRatio');
  });

  it('converts decimal ratio to cents', () => {
    const converted = convertIntervalNotation(
      { notation: 'decimalRatio', value: '2.0' },
      'cents',
      { format },
    );

    expect(converted.value).toBe('1200.000000c');
    expect(converted.approxValue?.meta.source).toBe('cents');
  });

  it('converts decimal ratio to fraction with explicit fit constraints', () => {
    const converted = convertIntervalNotation(
      { notation: 'decimalRatio', value: '1.5' },
      'fraction',
      {
        format,
        rationalFit: { maxDenominator: 64n },
      },
    );

    expect(converted.value).toBe('3/2');
    expect(converted.exactness).toBe('exact');
  });

  it('rejects decimal/cents to fraction conversion without fit constraints', () => {
    expect(() =>
      convertIntervalNotation(
        { notation: 'decimalRatio', value: '1.5' },
        'fraction',
        { format },
      ),
    ).toThrow(InvariantViolationError);
  });

  it('formats notation via dispatcher wrapper', () => {
    const formatted = formatNotation(
      { notation: 'fraction', value: '3/2' },
      'decimalRatio',
      { format },
    );

    expect(formatted).toBe('1.500000');
  });

  it('marks ED-fit outputs with ratio/cents source metadata', () => {
    const fit = fitNearestEdStep(parseFraction('3/2'), {
      divisions: 12n,
      period: parseFraction('2/1'),
      format,
    });

    expect(fit.fittedRatio.meta.source).toBe('decimalRatio');
    expect(fit.centsError.meta.source).toBe('cents');
  });
});
