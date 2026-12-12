import { BigRational } from '../../core/bigRational';
import {
  ExactIntervalValue,
  compareIntervalValues,
  divideIntervalValues,
  powerIntervalValue,
  composeIntervalValues,
} from '../../core/intervalValue';
import { InvariantViolationError } from '../../core/errors';
import { reduceIntervalValueToPeriod } from '../../tuning/reference';
import { createMosPattern, rotateMosPattern, MosPattern, MOS_LIMITS } from './mos';

export function mosEmbeddings(a: number, b: number, n: number) {
  createMosPattern(a, b);
  if (!Number.isSafeInteger(n) || n < 1 || n > 4096)
    throw new InvariantViolationError('Expected 1–4096 divisions.');
  const result: { a: number; b: number; L: number; s: number }[] = [];
  for (let s = 1; s * (a + b) < n; s++) {
    const L = (n - b * s) / a;
    if (Number.isInteger(L)) result.push({ a, b, L, s });
  }
  return result;
}
/** All distinct rotations, brightest first (sum of prefix heights). */
export function mosBrightness(pattern: MosPattern) {
  const p = rotateMosPattern(pattern, 0);
  return Array.from({ length: p.primitiveLength }, (_, rotation) => {
    const mode = rotateMosPattern(p, rotation);
    const brightness = mode.degrees.reduce(
      (h, d, i) => h + (d.outgoing === 'L' ? mode.degrees.length - 1 - i : 0),
      0
    );
    return { rotation, mode, brightness };
  }).sort((a, b) => b.brightness - a.brightness);
}
export function mosDaughters(pattern: MosPattern) {
  const { largeCount: a, smallCount: b } = rotateMosPattern(pattern, 0);
  // Each L splits into (L-s) and s. Which one is larger depends on hardness.
  return { hard: createMosPattern(a, a + b), soft: createMosPattern(a + b, a) };
}
export function mosParent(pattern: MosPattern) {
  const { largeCount: a, smallCount: b } = rotateMosPattern(pattern, 0);
  return a === b ? null : createMosPattern(Math.min(a, b), Math.abs(a - b));
}
const pow = (x: ExactIntervalValue, k: number) =>
  powerIntervalValue(x, BigRational.from(BigInt(k)));
const q = (a: number, b: number) => BigRational.from(BigInt(a), BigInt(b));
/** Farey neighbors bracket log_P(G). Distances bG-aP and cP-dG have
 * multiplicities d and b in the b+d note chain. Fractions are in periods.
 * A mediant hit terminates with equal steps. No binary64 logarithms. */
export function discoverMos(
  generator: ExactIntervalValue,
  period: ExactIntervalValue,
  maxDegrees = 128
) {
  if (!Number.isSafeInteger(maxDegrees) || maxDegrees < 2 || maxDegrees > MOS_LIMITS.degrees)
    throw new InvariantViolationError('Invalid MOS chain bound.');
  const g = reduceIntervalValueToPeriod(generator, period).remainder;
  if (!g.terms.length) return { levels: [], equalDivision: 1 };
  let a = 0,
    b = 1,
    c = 1,
    d = 1;
  const levels = [];
  while (b + d <= maxDegrees) {
    const left = divideIntervalValues(pow(g, b), pow(period, a));
    const right = divideIntervalValues(pow(period, c), pow(g, d));
    const cmp = compareIntervalValues(left, right);
    if (cmp === 0) return { levels, equalDivision: b + d };
    const upper = cmp > 0;
    const large = upper ? left : right,
      small = upper ? right : left;
    const boundary = q(a + c, b + d);
    const pattern = createMosPattern(upper ? d : b, upper ? b : d);
    levels.push({
      cardinality: b + d,
      pattern,
      large,
      small,
      lower: upper ? boundary : q(a, b),
      upper: upper ? q(c, d) : boundary,
      hardnessVsTwo: compareIntervalValues(large, composeIntervalValues(small, small)),
    });
    if (upper) {
      a += c;
      b += d;
    } else {
      c += a;
      d += b;
    }
  }
  return { levels, equalDivision: null };
}
