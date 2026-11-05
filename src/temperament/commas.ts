// Comma handling: the commas a temperament tempers out, and temperaments defined by commas.
// Exact and symbolic.
import { PrimeBasis } from '../basis/basis';
import { fromMonzoInBasis } from '../convert/exact/rational';
import { BigRational } from '../core/bigRational';
import { InvariantViolationError } from '../core/errors';
import { createMonzo, Monzo } from '../ji/types';
import { integerNullspace } from './linalg';
import { TemperamentMapping } from './mapping';

export interface TemperamentCommasSpec {}

function sameBasis(a: PrimeBasis, b: PrimeBasis): boolean {
  return a.primes.length === b.primes.length && a.primes.every((prime, i) => prime === b.primes[i]);
}

/**
 * A basis for the commas the mapping tempers out: the kernel lattice in Hermite normal form,
 * each comma then oriented to be greater than 1/1. Size = basis length − rank.
 */
export function commaBasis(mapping: TemperamentMapping): Monzo[] {
  const one = BigRational.fromInt(1);
  return integerNullspace(mapping.rows, mapping.basis.primes.length).map((vector) => {
    const monzo = createMonzo(mapping.basis, vector);
    return fromMonzoInBasis(monzo).cmp(one) < 0
      ? createMonzo(mapping.basis, vector.map((value) => -value))
      : monzo;
  });
}

/**
 * The temperament that tempers out exactly the lattice spanned by the given commas, in
 * canonical (defactored Hermite normal) form. Redundant commas are allowed.
 */
export function mappingFromCommas(basis: PrimeBasis, commas: readonly Monzo[]): TemperamentMapping {
  for (const comma of commas) {
    if (!sameBasis(basis, comma.basis)) {
      throw new InvariantViolationError('Every comma must use the same prime basis as the mapping.');
    }
  }
  const rows = integerNullspace(
    commas.map((comma) => comma.exponents),
    basis.primes.length,
  );
  if (rows.length === 0) {
    throw new InvariantViolationError('These commas temper out every interval.');
  }
  return { basis, rows };
}
