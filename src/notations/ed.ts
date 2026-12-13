import { BigRational } from '../core/bigRational';
import { InvariantViolationError } from '../core/errors';
import { EdStepIntervalExpr, makeEdStepExpr, makeRationalExpr } from '../core/types';
import {
  ExactIntervalValue,
  normalizeIntervalValue,
  normalizeIntervalValues,
  parseIntervalValueKey,
  powerIntervalValue,
  composeIntervalValues,
  intervalValueToRational,
} from '../core/intervalValue';
import { parseFraction } from './ratio';
export interface NotationEdSpec {}

export function parseEdStep(input: string): EdStepIntervalExpr {
  const match = /^([+-]?\d{1,78})\\(\d{1,78})(?:<(\d{1,1024}(?:\/\d{1,1024})?)>)?$/.exec(
    input.trim()
  );
  if (!match) throw new InvariantViolationError('Expected k\\N or k\\N<P>.');
  return makeEdStepExpr(BigInt(match[1]!), BigInt(match[2]!), parseFraction(match[3] ?? '2'));
}
export function formatEdStep(step: EdStepIntervalExpr) {
  return (
    step.steps +
    '\\' +
    step.divisions +
    (step.period.eq(BigRational.from(2n)) ? '' : '<' + step.period.toFractionString() + '>')
  );
}

/** Exact input only. Decimal ratios and cents have separate approximate parsers. */
export function parseExactInterval(text: string): ExactIntervalValue {
  const s = text.trim();
  if (s.startsWith('key:')) return parseIntervalValueKey(s.slice(4));
  if (!s || s.length > 8192) throw new InvariantViolationError('Invalid interval text length.');
  if (s.includes('\\')) return normalizeIntervalValue(parseEdStep(s));
  const parts = s.split(/[*·×]/).map((part) => {
    const match =
      /^(\(\s*\d+(?:\s*\/\s*\d+)?\s*\)|\d+(?:\s*\/\s*\d+)?)(?:\s*\^\s*(\(\s*-?\d+(?:\s*\/\s*\d+)?\s*\)|-?\d+(?:\s*\/\s*\d+)?))?$/.exec(
        part.trim()
      );
    if (!match)
      throw new InvariantViolationError('Expected an exact ratio, ED step or rational power.');
    const read = (x: string) => parseFraction(x.replace(/[()\s]/g, ''));
    return { base: makeRationalExpr(read(match[1]!)), exponent: read(match[2] ?? '1') };
  });
  const values = normalizeIntervalValues(parts.map((x) => x.base));
  return values
    .map((v, i) => powerIntervalValue(v, parts[i]!.exponent))
    .reduce(composeIntervalValues);
}
export function formatExactInterval(v: ExactIntervalValue) {
  if (v.terms.every((t) => t.exponent.den === 1n))
    return intervalValueToRational(v).toFractionString();
  return v.terms
    .map(
      ({ prime, exponent: e }) =>
        prime + '^(' + (e.den === 1n ? String(e.num) : e.toFractionString()) + ')'
    )
    .join('·');
}
