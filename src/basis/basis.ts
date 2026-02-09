// TODO: Define basis abstraction contracts.
export interface BasisSpec {}

import { InvariantViolationError } from '../core/errors';
import { isPrimeBigInt } from './primes';

export interface PrimeBasis {
  primes: readonly bigint[];
}

export function createPrimeBasis(primes: readonly bigint[]): PrimeBasis {
  for (let i = 0; i < primes.length; i += 1) {
    const prime = primes[i];
    if (prime === undefined) {
      throw new InvariantViolationError('Prime basis contains an undefined entry.');
    }
    if (!isPrimeBigInt(prime)) {
      throw new InvariantViolationError(
        `Prime basis entries must be prime integers >= 2; got ${prime.toString()}.`,
      );
    }

    if (i > 0) {
      const previous = primes[i - 1];
      if (previous === undefined) {
        throw new InvariantViolationError('Prime basis contains an undefined entry.');
      }
      if (prime <= previous) {
        throw new InvariantViolationError(
          'Prime basis must be strictly ascending with unique entries.',
        );
      }
    }
  }

  return { primes: [...primes] };
}

export function hasPrimeInBasis(basis: PrimeBasis, prime: bigint): boolean {
  return indexOfPrimeInBasis(basis, prime) >= 0;
}

export function indexOfPrimeInBasis(basis: PrimeBasis, prime: bigint): number {
  let low = 0;
  let high = basis.primes.length - 1;

  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const candidate = basis.primes[mid];
    if (candidate === undefined) {
      throw new InvariantViolationError('Prime basis lookup encountered undefined entry.');
    }

    if (candidate === prime) {
      return mid;
    }

    if (candidate < prime) {
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }

  return -1;
}

export function extendPrimeBasis(
  basis: PrimeBasis,
  extraPrimes: readonly bigint[],
): PrimeBasis {
  if (extraPrimes.length === 0) {
    return createPrimeBasis(basis.primes);
  }

  const merged = [...basis.primes];
  for (const prime of extraPrimes) {
    if (!isPrimeBigInt(prime)) {
      throw new InvariantViolationError(
        `Only prime values can extend a basis; got ${prime.toString()}.`,
      );
    }

    if (!merged.includes(prime)) {
      merged.push(prime);
    }
  }

  merged.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  return createPrimeBasis(merged);
}
