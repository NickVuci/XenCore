import { BigRational } from '../core/bigRational';
import { abs, gcd, lcm } from '../core/bigint';
import { InvariantViolationError } from '../core/errors';
import { makeRationalExpr } from '../core/types';
import {
  ExactIntervalValue,
  normalizeIntervalValues,
  intervalValueToRational,
  divideIntervalValues,
  intervalValueKey,
  compareIntervalValues,
} from '../core/intervalValue';
import { reduceIntervalValueToPeriod } from '../tuning/reference';
import {
  TemperamentSubgroup,
  subgroupCoordinates,
  intervalFromSubgroupCoordinates,
} from '../temperament/mapping';

function check(ok: boolean) {
  if (!ok) throw new InvariantViolationError('Expected bounded positive JI inputs.');
}
function ratios(xs: readonly BigRational[]) {
  check(xs.length > 0 && xs.length <= 512);
  return normalizeIntervalValues(xs.map(makeRationalExpr));
}
export function harmonicSegment(
  first: bigint,
  last: bigint,
  kind: 'harmonic' | 'subharmonic' = 'harmonic'
) {
  check(
    first > 0n &&
      last >= first &&
      last - first < 512n &&
      last < 1n << 128n &&
      (kind === 'harmonic' || kind === 'subharmonic')
  );
  const indices = Array.from({ length: Number(last - first) + 1 }, (_, i) =>
    kind === 'harmonic' ? first + BigInt(i) : last - BigInt(i)
  );
  const values = ratios(
    indices.map((i) =>
      kind === 'harmonic' ? BigRational.from(i, first) : BigRational.from(last, i)
    )
  );
  return indices.map((partial, i) => ({ kind, partial, interval: values[i]! }));
}
/** Distinct classes retain every generating numerator/denominator pair. */
export function tonalityDiamond(factors: readonly bigint[], period: ExactIntervalValue) {
  check(
    factors.length > 0 &&
      factors.length <= 32 &&
      new Set(factors).size === factors.length &&
      factors.every((f) => f > 0n && f < 1n << 64n)
  );
  const basis = ratios(factors.map((f) => BigRational.from(f)));
  const classes = new Map<
    string,
    {
      interval: ExactIntervalValue;
      pairs: { numerator: bigint; denominator: bigint; periodIndex: bigint }[];
    }
  >();
  basis.forEach((a, i) =>
    basis.forEach((b, j) => {
      const { remainder, index } = reduceIntervalValueToPeriod(divideIntervalValues(a, b), period);
      const key = intervalValueKey(remainder),
        item = classes.get(key) ?? { interval: remainder, pairs: [] };
      item.pairs.push({ numerator: factors[i]!, denominator: factors[j]!, periodIndex: index });
      classes.set(key, item);
    })
  );
  return [...classes.values()].sort((a, b) => compareIntervalValues(a.interval, b.interval));
}
export function oddLimitDiamond(limit: number) {
  check(Number.isSafeInteger(limit) && limit > 0 && limit <= 63 && limit % 2 === 1);
  return tonalityDiamond(
    Array.from({ length: (limit + 1) / 2 }, (_, i) => BigInt(2 * i + 1)),
    ratios([BigRational.from(2n)])[0]!
  );
}
export function jiLattice(
  subgroup: TemperamentSubgroup,
  bounds: readonly (readonly [bigint, bigint])[]
) {
  check(bounds.length === subgroup.dimension);
  let points: bigint[][] = [[]];
  for (const [lo, hi] of bounds) {
    check(
      lo <= hi &&
        abs(lo) <= 1000000n &&
        abs(hi) <= 1000000n &&
        BigInt(points.length) * (hi - lo + 1n) <= 512n
    );
    points = points.flatMap((p) =>
      Array.from({ length: Number(hi - lo + 1n) }, (_, i) => [...p, lo + BigInt(i)])
    );
  }
  return points.map((coordinates) => ({
    coordinates,
    interval: intervalFromSubgroupCoordinates(subgroup, coordinates),
  }));
}
export function analyzeJiChord(
  values: readonly ExactIntervalValue[],
  subgroup?: TemperamentSubgroup
) {
  check(values.length > 0 && values.length <= 512);
  const intervals = values.map(intervalValueToRational);
  // The greatest rational dividing all pitches into integral partials.
  let numerator = 0n,
    denominator = 1n;
  for (const r of intervals) {
    numerator = gcd(numerator, r.num);
    denominator = lcm(denominator, r.den);
    check(denominator.toString(2).length <= 65536);
  }
  const fundamental = BigRational.from(numerator, denominator);
  return {
    fundamental,
    partials: intervals.map((r) => r.div(fundamental).num),
    coordinates: subgroup ? values.map((x) => subgroupCoordinates(subgroup, x)) : null,
  };
}
export function jiDistance(a: ExactIntervalValue, b: ExactIntervalValue) {
  const comma = divideIntervalValues(a, b),
    r = intervalValueToRational(comma);
  const benedettiHeight = r.num * r.den;
  const tenneyHeight = comma.terms.reduce(
    (sum, t) => sum + Number(abs(t.exponent.num)) * Math.log2(Number(t.prime)),
    0
  );
  return { comma, benedettiHeight, tenneyHeight };
}
