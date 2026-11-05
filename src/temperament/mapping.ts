// Temperament mappings and vals. Exact and symbolic: no tuning targets, no floats in results.
// Ported in spirit from Temperament Lab (NickVuci/TemperamentExplorer); generalised to any rank,
// any prime basis and any rational equave. Terminology follows Keenan & Blumeyer's RTT guide.
import { createPrimeBasis, PrimeBasis } from '../basis/basis';
import { BigRational } from '../core/bigRational';
import { InvariantViolationError } from '../core/errors';
import { Monzo } from '../ji/types';
import { dotInteger, integerNullspace, matrixRank } from './linalg';

export interface TemperamentMappingSpec {}

/** A val: a covector mapping each basis prime to a whole number of steps, written ⟨a b c]. */
export interface Val {
  basis: PrimeBasis;
  entries: readonly bigint[];
}

/** A temperament mapping: full-rank rows of vals over a prime basis. Rank = number of rows. */
export interface TemperamentMapping {
  basis: PrimeBasis;
  rows: readonly (readonly bigint[])[];
}

function sameBasis(a: PrimeBasis, b: PrimeBasis): boolean {
  return a.primes.length === b.primes.length && a.primes.every((prime, i) => prime === b.primes[i]);
}

function assertSameBasis(a: PrimeBasis, b: PrimeBasis): void {
  if (!sameBasis(a, b)) {
    throw new InvariantViolationError('Prime bases must match.');
  }
}

export function createVal(basis: PrimeBasis, entries: readonly bigint[]): Val {
  if (entries.length !== basis.primes.length) {
    throw new InvariantViolationError('Val length must match basis length.');
  }
  if (entries.every((value) => value === 0n)) {
    throw new InvariantViolationError('A val must not be all zeros.');
  }
  return { basis: createPrimeBasis(basis.primes), entries: [...entries] };
}

export function createMapping(
  basis: PrimeBasis,
  rows: readonly (readonly bigint[])[],
): TemperamentMapping {
  if (rows.length === 0) {
    throw new InvariantViolationError('A mapping needs at least one row.');
  }
  for (const row of rows) {
    if (row.length !== basis.primes.length) {
      throw new InvariantViolationError('Mapping rows must match basis length.');
    }
  }
  if (matrixRank(rows) !== rows.length) {
    throw new InvariantViolationError('Mapping rows must be linearly independent.');
  }
  return { basis: createPrimeBasis(basis.primes), rows: rows.map((row) => [...row]) };
}

function pow(base: bigint, exponent: bigint): bigint {
  let result = 1n;
  let b = base;
  let e = exponent;
  while (e > 0n) {
    if (e & 1n) result *= b;
    b *= b;
    e >>= 1n;
  }
  return result;
}

/** Sign of p^(2n) − equave^k, computed exactly. */
function comparePowerToEquave(prime: bigint, twoN: bigint, equave: BigRational, k: bigint): number {
  // equave = a/b; compare p^(2n)·b^k with a^k (swap roles when k < 0).
  const a = equave.num;
  const b = equave.den;
  const left = k >= 0n ? pow(prime, twoN) * pow(b, k) : pow(prime, twoN) * pow(a, -k);
  const right = k >= 0n ? pow(a, k) : pow(b, -k);
  return left === right ? 0 : left > right ? 1 : -1;
}

/**
 * The patent val of an equal division: each prime mapped to round(n · log_equave(p)) steps.
 * Rounding is decided exactly (ties round up); the float estimate only seeds the search.
 */
export function patentVal(
  divisions: bigint,
  basis: PrimeBasis,
  equave: BigRational = BigRational.from(2n),
): Val {
  if (divisions < 1n) {
    throw new InvariantViolationError('Divisions must be a positive integer.');
  }
  if (equave.cmp(BigRational.fromInt(1)) <= 0) {
    throw new InvariantViolationError('The equave must be greater than 1/1.');
  }
  const twoN = 2n * divisions;
  const logEquave = Math.log(Number(equave.num)) - Math.log(Number(equave.den));
  const entries = basis.primes.map((prime) => {
    let k = BigInt(Math.round((Number(divisions) * Math.log(Number(prime))) / logEquave));
    // k must satisfy equave^(2k−1) ≤ p^(2n) < equave^(2k+1).
    while (comparePowerToEquave(prime, twoN, equave, 2n * k - 1n) < 0) k -= 1n;
    while (comparePowerToEquave(prime, twoN, equave, 2n * k + 1n) >= 0) k += 1n;
    return k;
  });
  return createVal(basis, entries);
}

export function mapMonzo(mapping: TemperamentMapping, monzo: Monzo): bigint[] {
  assertSameBasis(mapping.basis, monzo.basis);
  return mapping.rows.map((row) => dotInteger(row, monzo.exponents));
}

export function valTempersOut(val: Val, monzo: Monzo): boolean {
  assertSameBasis(val.basis, monzo.basis);
  return dotInteger(val.entries, monzo.exponents) === 0n;
}

export function tempersOut(mapping: TemperamentMapping, monzo: Monzo): boolean {
  return mapMonzo(mapping, monzo).every((value) => value === 0n);
}

export function mappingRank(mapping: TemperamentMapping): number {
  return mapping.rows.length;
}

function canonicalRows(basis: PrimeBasis, rows: readonly (readonly bigint[])[]): bigint[][] {
  const width = basis.primes.length;
  const commas = integerNullspace(rows, width);
  const canonical = integerNullspace(commas, width);
  if (canonical.length === 0) {
    throw new InvariantViolationError('The mapping tempers out every interval.');
  }
  return canonical;
}

/**
 * Canonical form: the defactored Hermite normal form. Two mappings describe the same
 * temperament exactly when their canonical forms are equal.
 */
export function canonicalMapping(mapping: TemperamentMapping): TemperamentMapping {
  return { basis: mapping.basis, rows: canonicalRows(mapping.basis, mapping.rows) };
}

export function mappingsEquivalent(a: TemperamentMapping, b: TemperamentMapping): boolean {
  if (!sameBasis(a.basis, b.basis)) {
    return false;
  }
  const left = canonicalRows(a.basis, a.rows);
  const right = canonicalRows(b.basis, b.rows);
  return (
    left.length === right.length &&
    left.every((row, i) => row.every((value, j) => value === right[i]?.[j]))
  );
}

/** The ET join (e.g. 12 & 19): the temperament supported by every given val. */
export function joinVals(vals: readonly Val[]): TemperamentMapping {
  const first = vals[0];
  if (first === undefined) {
    throw new InvariantViolationError('Join needs at least one val.');
  }
  for (const val of vals) {
    assertSameBasis(first.basis, val.basis);
  }
  return { basis: first.basis, rows: canonicalRows(first.basis, vals.map((val) => val.entries)) };
}

/** Equal divisions (1…maxDivisions) whose patent vals temper out every comma of the mapping. */
export function supportingEdos(
  mapping: TemperamentMapping,
  maxDivisions: bigint,
  equave: BigRational = BigRational.from(2n),
): bigint[] {
  const commas = integerNullspace(mapping.rows, mapping.basis.primes.length);
  const result: bigint[] = [];
  for (let n = 1n; n <= maxDivisions; n += 1n) {
    const val = patentVal(n, mapping.basis, equave);
    if (commas.every((comma) => dotInteger(val.entries, comma) === 0n)) {
      result.push(n);
    }
  }
  return result;
}
