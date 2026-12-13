// The exact row space represents a temperament. Concrete generator units and
// nonprimitive images belong to the supplied mapping, never its comparison key.
import { PrimeBasis } from '../basis/basis';
import { BigRational } from '../core/bigRational';
import { InvariantViolationError } from '../core/errors';
import {
  ExactIntervalValue,
  intervalValueKey,
  normalizeIntervalValue,
  compareIntervalValues,
  powerIntervalValue,
} from '../core/intervalValue';
import { makeRationalExpr } from '../core/types';
import { Monzo } from '../ji/types';
import { dotInteger, integerNullspace, IntegerMatrix, hermiteNormalForm } from './linalg';
import {
  createPrimeTemperamentSubgroup,
  createRegularTemperamentMapping,
  RegularTemperamentMapping as Mapping,
  TemperamentSubgroup,
  mapSubgroupCoordinates,
  temperamentKernelBasis,
  subgroupCoordinates,
  intervalFromSubgroupCoordinates,
} from './mapping';
import { findCatalogTemperament } from './catalog';
const rational = (x: BigRational) => normalizeIntervalValue(makeRationalExpr(x));
const one = rational(BigRational.from(1n));
const octave = BigRational.from(2n);
function check(ok: boolean, msg = 'Incompatible ordered subgroup bases.'): asserts ok {
  if (!ok) throw new InvariantViolationError(msg);
}
type Basis = PrimeBasis | TemperamentSubgroup;
function subgroup(b: Basis) {
  return 'embedding' in b ? b : createPrimeTemperamentSubgroup(b.primes);
}
function same(a: TemperamentSubgroup, b: TemperamentSubgroup) {
  return (
    a.dimension === b.dimension &&
    a.basis.every((v, i) => intervalValueKey(v) === intervalValueKey(b.basis[i]!))
  );
}
export function createMapping(b: Basis, rows: IntegerMatrix) {
  return createRegularTemperamentMapping(subgroup(b), rows);
}
export function catalogMapping(key: string) {
  const item = findCatalogTemperament(key);
  check(!!item, 'Unknown temperament.');
  return createMapping({ primes: item.basis }, item.mapping);
}
export interface Val {
  readonly subgroup: TemperamentSubgroup;
  readonly entries: readonly bigint[];
}
export function createVal(b: Basis, entries: readonly bigint[]): Val {
  const mapping = createMapping(b, [entries]);
  return Object.freeze({ subgroup: mapping.subgroup, entries: mapping.matrix[0]! });
}
// Compare with half-step boundaries. Exact ties go to the higher integer.
export function nearestEdIndex(
  x: ExactIntervalValue,
  n: bigint,
  period: ExactIntervalValue
): bigint {
  check(
    typeof n === 'bigint' && n > 0n && n <= 4096n && compareIntervalValues(period, one) > 0,
    'Invalid ED size or period.'
  );
  const target = powerIntervalValue(x, BigRational.from(2n * n));
  const above = (k: bigint) =>
    compareIntervalValues(target, powerIntervalValue(period, BigRational.from(2n * k - 1n))) >= 0;
  let lo = -1n,
    hi = 1n;
  while (above(hi)) {
    lo = hi;
    hi *= 2n;
  }
  while (!above(lo)) {
    hi = lo;
    lo *= 2n;
  }
  while (hi - lo > 1n) {
    const mid = lo + (hi - lo) / 2n;
    if (above(mid)) lo = mid;
    else hi = mid;
  }
  return lo;
}
export function patentVal(n: bigint, b: Basis, equave: BigRational | ExactIntervalValue = octave) {
  const s = subgroup(b),
    period = equave instanceof BigRational ? rational(equave) : equave;
  return createVal(
    s,
    s.basis.map((x) => nearestEdIndex(x, n, period))
  );
}
export function valSteps(val: Val, x: ExactIntervalValue) {
  const coords = subgroupCoordinates(val.subgroup, x);
  check(coords !== null, 'Interval outside val subgroup.');
  return dotInteger(val.entries, coords);
}
export function mapMonzo(m: Mapping, x: Monzo) {
  check(same(m.subgroup, subgroup(x.basis)));
  return mapSubgroupCoordinates(m, x.exponents);
}
export function tempersOut(m: Mapping, x: Monzo) {
  return mapMonzo(m, x).every((y) => y === 0n);
}
export function valTempersOut(v: Val, x: Monzo) {
  check(same(v.subgroup, subgroup(x.basis)));
  return dotInteger(v.entries, x.exponents) === 0n;
}
export function commaBasis(m: Mapping): Monzo[] {
  const basis = { primes: m.subgroup.primes };
  check(same(m.subgroup, subgroup(basis)), 'Monzo output requires a prime basis.');
  return hermiteNormalForm(temperamentKernelBasis(m)).map((row) => ({
    basis,
    exponents:
      compareIntervalValues(intervalFromSubgroupCoordinates(m.subgroup, row), one) < 0
        ? row.map((x) => -x)
        : row,
  }));
}
export function mappingFromCommas(
  b: Basis,
  commas: readonly (Monzo | ExactIntervalValue | readonly bigint[])[]
) {
  const s = subgroup(b);
  check(commas.length <= 64, 'Too many input commas.');
  const rows = commas.map((c) => {
    if ('terms' in c) {
      const x = subgroupCoordinates(s, c);
      check(x !== null, 'Comma outside subgroup.');
      return x;
    }
    if ('exponents' in c) {
      check(same(s, subgroup(c.basis)));
      return c.exponents;
    }
    return c;
  });
  return createMapping(s, integerNullspace(rows, s.dimension));
}
export function canonicalMapping(m: Mapping) {
  return mappingFromCommas(m.subgroup, temperamentKernelBasis(m));
}
export function mappingsEquivalent(a: Mapping, b: Mapping) {
  if (!same(a.subgroup, b.subgroup) || a.rank !== b.rank) return false;
  const rows = canonicalMapping(b).matrix;
  return canonicalMapping(a).matrix.every((r, i) => r.every((x, j) => x === rows[i]![j]));
}
export function joinVals(vals: readonly Val[]) {
  const v = vals[0];
  check(
    !!v && vals.length <= 64 && vals.every((x) => same(x.subgroup, v.subgroup)),
    'Expected 1–64 vals on a common basis.'
  );
  return mappingFromCommas(
    v.subgroup,
    integerNullspace(
      vals.map((x) => x.entries),
      v.subgroup.dimension
    )
  );
}
/** Sum and intersection of rational val spaces. A zero-rank meet is unsupported. */
export function joinTemperaments(a: Mapping, b: Mapping) {
  check(same(a.subgroup, b.subgroup));
  return mappingFromCommas(
    a.subgroup,
    integerNullspace([...a.matrix, ...b.matrix], a.subgroup.dimension)
  );
}
export function meetTemperaments(a: Mapping, b: Mapping) {
  check(same(a.subgroup, b.subgroup));
  return mappingFromCommas(a.subgroup, [
    ...temperamentKernelBasis(a),
    ...temperamentKernelBasis(b),
  ]);
}
export function supportingEdos(
  m: Mapping,
  max: bigint,
  equave: BigRational | ExactIntervalValue = octave
) {
  check(max > 0n && max <= 512n, 'Search size must be 1–512.');
  const kernel = temperamentKernelBasis(m),
    result: bigint[] = [];
  for (let n = 1n; n <= max; n++) {
    const val = patentVal(n, m.subgroup, equave);
    if (kernel.every((c) => dotInteger(val.entries, c) === 0n)) result.push(n);
  }
  return result;
}

/** Change source coordinates without silently restricting to a proper sublattice. */
export function rebaseTemperament(m: Mapping, target: TemperamentSubgroup) {
  check(
    m.subgroup.dimension === target.dimension &&
      m.subgroup.basis.every((x) => subgroupCoordinates(target, x) !== null)
  );
  const cols = target.basis.map((x) => {
    const v = subgroupCoordinates(m.subgroup, x);
    check(v !== null);
    return mapSubgroupCoordinates(m, v);
  });
  return createMapping(
    target,
    m.matrix.map((_, i) => cols.map((col) => col[i]!))
  );
}

/** Squared Euclidean covolume of the saturated row lattice in the supplied
 * ordered coordinates, det(M Mᵀ). Bareiss elimination uses exact division. */
export function temperamentComplexity(m: Mapping) {
  const rows = canonicalMapping(m).matrix;
  const gram = rows.map((r) => rows.map((c) => dotInteger(r, c)));
  let previous = 1n;
  for (let k = 0; k < rows.length - 1; k++) {
    const pivot = gram[k]![k]!;
    for (let i = k + 1; i < rows.length; i++)
      for (let j = k + 1; j < rows.length; j++) {
        gram[i]![j] = (gram[i]![j]! * pivot - gram[i]![k]! * gram[k]![j]!) / previous;
      }
    previous = pivot;
  }
  return {
    rank: m.rank,
    nullity: m.nullity,
    imageIndex: m.imageIndex,
    squaredCovolume: gram[m.rank - 1]![m.rank - 1]!,
  };
}
