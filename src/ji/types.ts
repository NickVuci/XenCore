import {
  PrimeBasis,
  createPrimeBasis,
  hasPrimeInBasis,
  indexOfPrimeInBasis,
} from '../basis/basis';
import { stableHashMonzoShape } from '../core/hash';
import { InvariantViolationError } from '../core/errors';

/**
 * Canonical dense monzo representation indexed by a canonical prime basis.
 */
export interface Monzo {
  basis: PrimeBasis;
  exponents: readonly bigint[];
}

/**
 * Sparse prime-exponent entry used for explicit adapter conversion.
 */
export interface SparseMonzoEntry {
  prime: bigint;
  exponent: bigint;
}

/**
 * Creates a canonical dense monzo from basis and exponent vector.
 */
export function createMonzo(
  basis: PrimeBasis,
  exponents: readonly bigint[],
): Monzo {
  if (basis.primes.length !== exponents.length) {
    throw new InvariantViolationError(
      'Monzo exponent vector length must match basis length.',
    );
  }

  return {
    basis: createPrimeBasis(basis.primes),
    exponents: [...exponents],
  };
}

/**
 * Converts dense monzo form to sparse adapter form by omitting zero exponents.
 */
export function toSparseMonzo(monzo: Monzo): readonly SparseMonzoEntry[] {
  const sparse: SparseMonzoEntry[] = [];

  for (let i = 0; i < monzo.exponents.length; i += 1) {
    const exponent = monzo.exponents[i];
    if (exponent === undefined) {
      throw new InvariantViolationError(
        'Monzo exponent vector contains an undefined entry.',
      );
    }
    if (exponent !== 0n) {
      const prime = monzo.basis.primes[i];
      if (prime === undefined) {
        throw new InvariantViolationError('Monzo basis contains an undefined entry.');
      }
      sparse.push({
        prime,
        exponent,
      });
    }
  }

  return sparse;
}

/**
 * Converts sparse adapter form into canonical dense monzo form.
 */
export function fromSparseMonzo(
  basis: PrimeBasis,
  entries: readonly SparseMonzoEntry[],
): Monzo {
  createPrimeBasis(basis.primes);
  const exponents = new Array<bigint>(basis.primes.length).fill(0n);

  for (const entry of entries) {
    if (!hasPrimeInBasis(basis, entry.prime)) {
      throw new InvariantViolationError(
        `Sparse monzo contains prime outside basis: ${entry.prime.toString()}.`,
      );
    }

    const index = indexOfPrimeInBasis(basis, entry.prime);
    if (index < 0) {
      throw new InvariantViolationError('Sparse monzo basis lookup failed.');
    }

    if (exponents[index] !== 0n) {
      throw new InvariantViolationError(
        `Sparse monzo contains duplicate prime entry: ${entry.prime.toString()}.`,
      );
    }

    exponents[index] = entry.exponent;
  }

  return createMonzo(basis, exponents);
}

/**
 * Computes deterministic structural hash for canonical monzo data.
 */
export function hashMonzo(monzo: Monzo): string {
  return stableHashMonzoShape(monzo.basis.primes, monzo.exponents);
}
