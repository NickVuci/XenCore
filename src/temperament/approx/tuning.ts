// Tuning a temperament: APPROXIMATE by design. Every result here is a floating-point size in
// cents. The exact, symbolic layer (mapping, commas, linalg) never imports this module.
// Ported from Temperament Lab (weil-tuning.mjs, pitch.mjs) and generalised to any rank.
import { PrimeBasis } from '../../basis/basis';
import { InvariantViolationError } from '../../core/errors';
import { Monzo } from '../../ji/types';
import { mapMonzo, TemperamentMapping } from '../mapping';

/** Sizes of the mapping's generators, in cents, in the order of its rows. */
export interface GeneratorTuning {
  generatorsCents: readonly number[];
}

export function justPrimeCents(basis: PrimeBasis): number[] {
  return basis.primes.map((prime) => 1200 * Math.log2(Number(prime)));
}

function rowsAsNumbers(mapping: TemperamentMapping): number[][] {
  return mapping.rows.map((row) => row.map((value) => Number(value)));
}

function assertTuningFits(mapping: TemperamentMapping, tuning: GeneratorTuning): void {
  if (tuning.generatorsCents.length !== mapping.rows.length) {
    throw new InvariantViolationError('A tuning needs one generator size per mapping row.');
  }
}

/** Tempered size of each basis prime. */
export function tuningMapCents(mapping: TemperamentMapping, tuning: GeneratorTuning): number[] {
  assertTuningFits(mapping, tuning);
  const rows = rowsAsNumbers(mapping);
  return mapping.basis.primes.map((_, i) =>
    rows.reduce((sum, row, a) => sum + (tuning.generatorsCents[a] ?? 0) * (row[i] ?? 0), 0),
  );
}

export function primeErrorsCents(mapping: TemperamentMapping, tuning: GeneratorTuning): number[] {
  const just = justPrimeCents(mapping.basis);
  return tuningMapCents(mapping, tuning).map((cents, i) => cents - (just[i] ?? 0));
}

export function temperedMonzoCents(
  mapping: TemperamentMapping,
  tuning: GeneratorTuning,
  monzo: Monzo,
): number {
  assertTuningFits(mapping, tuning);
  return mapMonzo(mapping, monzo).reduce(
    (sum, count, a) => sum + Number(count) * (tuning.generatorsCents[a] ?? 0),
    0,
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
  return m.map((row, i) => row[n]! / row[i]!);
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
  const just = justPrimeCents(mapping.basis);
  const d = just.length;
  const r = rows.length;
  const weighted = rows.map((row) => row.map((value, i) => value * (problem.weights[i] ?? 0)));
  const target = just.map((value, i) => value * (problem.weights[i] ?? 0));
  const inner = (x: number[], y: number[]) => {
    let total = 0;
    for (let i = 0; i < d; i += 1) {
      for (let k = 0; k < d; k += 1) total += (x[i] ?? 0) * (problem.metric[i]?.[k] ?? 0) * (y[k] ?? 0);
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
    Array.from({ length: size }, (_, k) => (i === k ? 1 : 0) - 1 / (size + 1)),
  );
}

function weilWeights(basis: PrimeBasis): number[] {
  return basis.primes.map((prime) => 1 / Math.log2(Number(prime)));
}

/**
 * Weil–Euclidean (WE) tuning: minimises z·z − (Σz)²/(d+1), where z is each prime's
 * error divided by log2 of the prime. Every generator, the period included, is optimised.
 */
export function weilEuclideanTuning(mapping: TemperamentMapping): GeneratorTuning {
  const d = mapping.basis.primes.length;
  return solveTuning(mapping, { weights: weilWeights(mapping.basis), metric: weilMetric(d), pureReference: false });
}

/**
 * Constrained Weil–Euclidean (CWE): the WE optimum with the first basis prime (normally the
 * octave, 2/1) held pure.
 */
export function constrainedWeilEuclideanTuning(mapping: TemperamentMapping): GeneratorTuning {
  const d = mapping.basis.primes.length;
  return solveTuning(mapping, { weights: weilWeights(mapping.basis), metric: weilMetric(d), pureReference: true });
}

/**
 * Prime least squares (Temperament Lab's legacy fit): the reference prime pure, then the
 * unweighted squared cents errors of the other primes minimised.
 */
export function primeLeastSquaresTuning(mapping: TemperamentMapping): GeneratorTuning {
  const d = mapping.basis.primes.length;
  const weights = mapping.basis.primes.map((_, i) => (i === 0 ? 0 : 1));
  const identity = Array.from({ length: d }, (_, i) => Array.from({ length: d }, (_, k) => (i === k ? 1 : 0)));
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
  tuning: GeneratorTuning,
): { mapping: TemperamentMapping; tuning: GeneratorTuning } {
  assertTuningFits(mapping, tuning);
  const [periodRow, generatorRow] = mapping.rows;
  if (mapping.rows.length !== 2 || periodRow === undefined || generatorRow === undefined) {
    throw new InvariantViolationError('Min-generator form applies to rank-2 mappings only.');
  }
  if (generatorRow[0] !== 0n) {
    throw new InvariantViolationError('Put the mapping in period-generator form first (canonicalMapping).');
  }
  const period = tuning.generatorsCents[0] ?? Number.NaN;
  let generator = tuning.generatorsCents[1] ?? Number.NaN;
  if (!(period > 0) || !Number.isFinite(generator)) {
    throw new InvariantViolationError('The tuning must give a positive period and a finite generator.');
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
    mapping: { basis: mapping.basis, rows: [first, second] },
    tuning: { generatorsCents: [period, generator] },
  };
}
