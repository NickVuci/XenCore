import { evaluateIntervalValueCents, intervalValueToRational } from '../core/intervalValue';
import { InvariantViolationError } from '../core/errors';
import { KeyboardMap } from './keyboard';
export interface ExportSclSpec {
  description?: string;
}
export function exportScl(map: KeyboardMap, { description = 'XenCore scale' }: ExportSclSpec = {}) {
  const title = description
    .replace(/[\p{Cc}\p{Zl}\p{Zp}]/gu, ' ')
    .trim()
    .replace(/^!+/, '')
    .trim();
  const rows = map.intervals.map((v) => {
    if (v.terms.every((t) => t.exponent.den === 1n)) {
      const r = intervalValueToRational(v);
      if (r.num <= 2147483647n && r.den <= 2147483647n) return r.toFractionString();
    }
    const c = evaluateIntervalValueCents(v).toFixed(10);
    if (!(Number(c) > 0))
      throw new InvariantViolationError('Scala precision would collapse a degree.');
    return c;
  });
  if (new Set(rows).size !== rows.length)
    throw new InvariantViolationError('Scala precision would merge degrees.');
  return ['! XenCore', title || 'XenCore scale', String(rows.length), '!', ...rows, ''].join('\n');
}
