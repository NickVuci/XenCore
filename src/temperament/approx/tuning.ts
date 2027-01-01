// Tuning a temperament: APPROXIMATE by design. Every result here is a floating-point size in
// cents. The exact, symbolic layer (mapping, commas, linalg) never imports this module.
// Ported from Temperament Lab (weil-tuning.mjs, pitch.mjs) and generalised to any rank.
import { PrimeBasis } from '../../basis/basis';
import { InvariantViolationError } from '../../core/errors';
import { Monzo } from '../../ji/types';
import { mapMonzo } from '../algebra';
import {
  createRegularTemperamentMapping,
  RegularTemperamentMapping as TemperamentMapping,
} from '../mapping';
import { mapTemperamentInterval } from '../mapping';
import { ExactIntervalValue, evaluateIntervalValueCents } from '../../core/intervalValue';

/** Sizes of the mapping's generators, in cents, in the order of its rows. */
export interface GeneratorTuning {
  generatorsCents: readonly number[];
}

export function justPrimeCents(basis: PrimeBasis): number[] {
  return basis.primes.map((prime) => 1200 * Math.log2(Number(prime)));
}

function rowsAsNumbers(mapping: TemperamentMapping): number[][] {
  return mapping.matrix.map((row) => row.map((value) => Number(value)));
}

function assertTuningFits(mapping: TemperamentMapping, tuning: GeneratorTuning): void {
  if (
    !tuning.generatorsCents.every(Number.isFinite) ||
    tuning.generatorsCents.length !== mapping.matrix.length
  ) {
    throw new InvariantViolationError('A tuning needs one generator size per mapping row.');
  }
}

/** Tempered size of each basis prime. */
export function tuningMapCents(mapping: TemperamentMapping, tuning: GeneratorTuning): number[] {
  assertTuningFits(mapping, tuning);
  const rows = rowsAsNumbers(mapping);
  return mapping.subgroup.basis.map((_, i) =>
    rows.reduce((sum, row, a) => sum + (tuning.generatorsCents[a] ?? 0) * (row[i] ?? 0), 0)
  );
}

export function primeErrorsCents(mapping: TemperamentMapping, tuning: GeneratorTuning): number[] {
  const just = mapping.subgroup.basis.map(evaluateIntervalValueCents);
  return tuningMapCents(mapping, tuning).map((cents, i) => cents - (just[i] ?? 0));
}

export function temperedMonzoCents(
  mapping: TemperamentMapping,
  tuning: GeneratorTuning,
  monzo: Monzo
): number {
  assertTuningFits(mapping, tuning);
  return mapMonzo(mapping, monzo).reduce(
    (sum, count, a) => sum + Number(count) * (tuning.generatorsCents[a] ?? 0),
    0
  );
}

function solveLinear(matrix: number[][], rhs: number[]): number[] {
  const n = rhs.length;
  const m = matrix.map((row, i) => [...row, rhs[i] ?? 0]);
  for (let col = 0; col < n; col += 1) {
    let pivot = col;
    for (let r = col + 1; r < n; r += 1) {
      if (Math.abs(m[r]![col]!) > Math.abs(m[pivot]![col]!)) pivot = r;
    }
    if (!(Math.abs(m[pivot]![col]!) > 1e-12)) {
      throw new InvariantViolationError('This mapping does not determine a unique tuning.');
    }
    [m[col], m[pivot]] = [m[pivot]!, m[col]!];
    for (let r = 0; r < n; r += 1) {
      if (r === col) continue;
      const factor = m[r]![col]! / m[col]![col]!;
      for (let c = col; c <= n; c += 1) m[r]![c]! -= factor * m[col]![c]!;
    }
  }
  const result = m.map((row, i) => row[n]! / row[i]!);
  if (!result.every(Number.isFinite))
    throw new InvariantViolationError('Numerically unstable tuning.');
  return result;
}

interface TuningProblem {
  /** Per-prime weight applied to errors (0 excludes a prime). */
  weights: number[];
  /** Quadratic form on weighted errors. */
  metric: number[][];
  /** Hold the first basis prime (the reference interval) pure. */
  pureReference: boolean;
}

function solveTuning(mapping: TemperamentMapping, problem: TuningProblem): GeneratorTuning {
  const rows = rowsAsNumbers(mapping);
  const just = mapping.subgroup.basis.map(evaluateIntervalValueCents);
  const d = just.length;
  const r = rows.length;
  const weighted = rows.map((row) => row.map((value, i) => value * (problem.weights[i] ?? 0)));
  const target = just.map((value, i) => value * (problem.weights[i] ?? 0));
  const inner = (x: number[], y: number[]) => {
    let total = 0;
    for (let i = 0; i < d; i += 1) {
      for (let k = 0; k < d; k += 1)
        total += (x[i] ?? 0) * (problem.metric[i]?.[k] ?? 0) * (y[k] ?? 0);
    }
    return total;
  };
  const gram = weighted.map((a) => weighted.map((b) => inner(a, b)));
  const rhs = weighted.map((a) => inner(a, target));

  if (!problem.pureReference) {
    return { generatorsCents: solveLinear(gram, rhs) };
  }
  // Lagrange multiplier for Σ g_a · rows[a][0] = just[0].
  const constraint = rows.map((row) => row[0] ?? 0);
  const system = gram.map((row, a) => [...row, constraint[a] ?? 0]);
  system.push([...constraint, 0]);
  const solution = solveLinear(system, [...rhs, just[0] ?? 0]);
  return { generatorsCents: solution.slice(0, r) };
}

function weilMetric(size: number): number[][] {
  return Array.from({ length: size }, (_, i) =>
    Array.from({ length: size }, (_, k) => (i === k ? 1 : 0) - 1 / (size + 1))
  );
}

function weilWeights(mapping: TemperamentMapping): number[] {
  // For a composite basis interval use its log-product (Tenney) height.
  return mapping.subgroup.basis.map(
    (v) =>
      1 /
      v.terms.reduce((h, t) => h + Math.abs(Number(t.exponent.num)) * Math.log2(Number(t.prime)), 0)
  );
}

/**
 * Weil–Euclidean (WE) tuning: minimises z·z − (Σz)²/(d+1), where z is each prime's
 * error divided by log2 of the prime. Every generator, the period included, is optimised.
 */
export function weilEuclideanTuning(mapping: TemperamentMapping): GeneratorTuning {
  const d = mapping.subgroup.basis.length;
  return solveTuning(mapping, {
    weights: weilWeights(mapping),
    metric: weilMetric(d),
    pureReference: false,
  });
}

/**
 * Constrained Weil–Euclidean (CWE): the WE optimum with the first basis prime (normally the
 * octave, 2/1) held pure.
 */
export function constrainedWeilEuclideanTuning(mapping: TemperamentMapping): GeneratorTuning {
  const d = mapping.subgroup.basis.length;
  return solveTuning(mapping, {
    weights: weilWeights(mapping),
    metric: weilMetric(d),
    pureReference: true,
  });
}

/**
 * Prime least squares (Temperament Lab's legacy fit): the reference prime pure, then the
 * unweighted squared cents errors of the other primes minimised.
 */
export function primeLeastSquaresTuning(mapping: TemperamentMapping): GeneratorTuning {
  const d = mapping.subgroup.basis.length;
  const weights = mapping.subgroup.basis.map((_, i) => (i === 0 ? 0 : 1));
  const identity = Array.from({ length: d }, (_, i) =>
    Array.from({ length: d }, (_, k) => (i === k ? 1 : 0))
  );
  return solveTuning(mapping, { weights, metric: identity, pureReference: true });
}

/**
 * Rank-2 min-generator form: the first generator is the period, and the second is reduced
 * (by exact row operations on the mapping) to lie between 0 and half the period, as judged
 * by the given tuning. Requires period-generator form (second row starts with 0); the
 * canonical mapping always has it.
 */
export function minGeneratorForm(
  mapping: TemperamentMapping,
  tuning: GeneratorTuning
): { mapping: TemperamentMapping; tuning: GeneratorTuning } {
  assertTuningFits(mapping, tuning);
  const [periodRow, generatorRow] = mapping.matrix;
  if (mapping.matrix.length !== 2 || periodRow === undefined || generatorRow === undefined) {
    throw new InvariantViolationError('Min-generator form applies to rank-2 mappings only.');
  }
  if (generatorRow[0] !== 0n) {
    throw new InvariantViolationError(
      'Put the mapping in period-generator form first (canonicalMapping).'
    );
  }
  const period = tuning.generatorsCents[0] ?? Number.NaN;
  let generator = tuning.generatorsCents[1] ?? Number.NaN;
  if (!(period > 0) || !Number.isFinite(generator)) {
    throw new InvariantViolationError(
      'The tuning must give a positive period and a finite generator.'
    );
  }
  let first = [...periodRow];
  let second = [...generatorRow];
  const shift = Math.floor(generator / period);
  generator -= shift * period;
  first = first.map((value, i) => value + BigInt(shift) * (second[i] ?? 0n));
  if (generator > period / 2) {
    generator = period - generator;
    first = first.map((value, i) => value + (second[i] ?? 0n));
    second = second.map((value) => -value);
  }
  return {
    mapping: createRegularTemperamentMapping(mapping.subgroup, [first, second]),
    tuning: { generatorsCents: [period, generator] },
  };
}

/** Compare tunings on the same ordered subgroup. All errors are in cents. */
export function compareGeneratorTunings(
  mapping: TemperamentMapping,
  tunings: readonly GeneratorTuning[]
) {
  return tunings
    .map((tuning) => {
      const errors = primeErrorsCents(mapping, tuning);
      return {
        tuning,
        errors,
        rmsError: Math.sqrt(errors.reduce((a, x) => a + x * x, 0) / errors.length),
        maxError: Math.max(...errors.map(Math.abs)),
      };
    })
    .sort((a, b) => a.rmsError - b.rmsError);
}

// ---- Rank 2 with a pure period: tunings for chosen intervals ----------------
// The first basis interval stays pure, so the period is known and only the generator is open.
// Interval i then has the error b·g − c: b generators of it, and c is what they should add up to.

interface GeneratorTargets {
  period: number;
  targets: { count: number; size: number }[];
}

function generatorTargets(
  mapping: TemperamentMapping,
  intervals: readonly ExactIntervalValue[]
): GeneratorTargets {
  const [periodRow, generatorRow] = mapping.matrix;
  const reference = mapping.subgroup.basis[0];
  if (
    mapping.matrix.length !== 2 ||
    !periodRow ||
    !generatorRow ||
    !reference ||
    generatorRow[0] !== 0n ||
    !((periodRow[0] ?? 0n) > 0n)
  ) {
    throw new InvariantViolationError('Expected a rank-2 mapping in period-generator form.');
  }
  const period = evaluateIntervalValueCents(reference) / Number(periodRow[0]);
  const targets = intervals.map((interval) => {
    const [periods, count] = mapTemperamentInterval(mapping, interval).generatorCoordinates;
    return {
      count: Number(count),
      size: evaluateIntervalValueCents(interval) - Number(periods) * period,
    };
  });
  if (!targets.some((t) => t.count !== 0)) {
    throw new InvariantViolationError('None of these intervals depends on the generator.');
  }
  return { period, targets };
}

/** The first basis interval pure, and the unweighted squared cents errors of the intervals minimised. */
export function targetLeastSquaresTuning(
  mapping: TemperamentMapping,
  intervals: readonly ExactIntervalValue[]
): GeneratorTuning {
  const { period, targets } = generatorTargets(mapping, intervals);
  const top = targets.reduce((sum, t) => sum + t.count * t.size, 0);
  const bottom = targets.reduce((sum, t) => sum + t.count * t.count, 0);
  return { generatorsCents: [period, top / bottom] };
}

/**
 * The first basis interval pure, and the largest cents error among the intervals as small as it can be. That error is
 * convex in the generator, so its least value is where two of the lines ±(b·g − c) cross. When a range of generators is
 * equally good, because an interval without the generator has the largest error, the one nearest least squares is taken.
 */
export function minimaxTuning(
  mapping: TemperamentMapping,
  intervals: readonly ExactIntervalValue[]
): GeneratorTuning {
  const { period, targets } = generatorTargets(mapping, intervals);
  if (targets.length > 256) throw new InvariantViolationError('At most 256 intervals.');
  const worst = (g: number) =>
    targets.reduce((most, t) => Math.max(most, Math.abs(t.count * g - t.size)), 0);
  const crossings: number[] = [];
  targets.forEach((a, i) => {
    if (a.count !== 0) crossings.push(a.size / a.count);
    for (const b of targets.slice(0, i)) {
      if (a.count !== b.count) crossings.push((a.size - b.size) / (a.count - b.count));
      if (a.count !== -b.count) crossings.push((a.size + b.size) / (a.count + b.count));
    }
  });
  const errors = crossings.map(worst);
  const least = errors.reduce((a, b) => Math.min(a, b), Infinity);
  const good = crossings.filter((_, i) => errors[i]! <= least + 1e-9);
  const low = Math.min(...good);
  const high = Math.max(...good);
  const middle = targetLeastSquaresTuning(mapping, intervals).generatorsCents[1]!;
  return { generatorsCents: [period, Math.min(high, Math.max(low, middle))] };
}

/** What an equal division gives the period and the generator, in its steps, or null when it doesn't support the mapping. */
export function edGeneratorSteps(
  mapping: TemperamentMapping,
  val: readonly bigint[]
): { period: bigint; generator: bigint } | null {
  const [periodRow, generatorRow] = mapping.matrix;
  const q = periodRow?.[0];
  if (mapping.matrix.length !== 2 || !periodRow || !generatorRow || !q || generatorRow[0] !== 0n) {
    throw new InvariantViolationError('Expected a rank-2 mapping in period-generator form.');
  }
  if (val.length !== periodRow.length || val[0]! % q !== 0n) return null;
  const period = val[0]! / q;
  const i = generatorRow.findIndex((x) => x !== 0n);
  const rest = val[i]! - period * periodRow[i]!;
  if (rest % generatorRow[i]! !== 0n) return null;
  const generator = rest / generatorRow[i]!;
  return val.every((x, k) => x === period * periodRow[k]! + generator * generatorRow[k]!)
    ? { period, generator }
    : null;
}
