// TODO: Define just intonation types.
export interface JiTypesSpec {}

import {
  PrimeBasis,
  createPrimeBasis,
  hasPrimeInBasis,
  indexOfPrimeInBasis,
} from '../basis/basis';
import { InvariantViolationError } from '../core/errors';

export interface Monzo {
  basis: PrimeBasis;
  exponents: readonly bigint[];
}

export interface SparseMonzoEntry {
  prime: bigint;
  exponent: bigint;
}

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
