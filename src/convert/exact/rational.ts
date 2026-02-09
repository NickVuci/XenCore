// TODO: Define exact rational conversion contracts.
export interface ConvertExactRationalSpec {}

import { createPrimeBasis, extendPrimeBasis, PrimeBasis } from '../../basis/basis';
import { factorInteger } from '../../basis/factor';
import { BigRational } from '../../core/bigRational';
import { InvariantViolationError } from '../../core/errors';
import { createMonzo, Monzo } from '../../ji/types';

function factorExponentMap(n: bigint): Map<bigint, bigint> {
  const factorization = factorInteger(n);
  const map = new Map<bigint, bigint>();
  for (const factor of factorization.factors) {
    map.set(factor.prime, factor.exponent);
  }
  return map;
}

function powBigInt(base: bigint, exponent: bigint): bigint {
  let result = 1n;
  for (let i = 0n; i < exponent; i += 1n) {
    result *= base;
  }
  return result;
}

export function toMonzoInBasis(ratio: BigRational, basis: PrimeBasis): Monzo {
  if (ratio.num <= 0n) {
    throw new InvariantViolationError(
      'Rational-to-monzo conversion requires a strictly positive ratio.',
    );
  }

  const numeratorFactors = factorExponentMap(ratio.num);
  const denominatorFactors = factorExponentMap(ratio.den);
  const allPrimes = new Set<bigint>([
    ...numeratorFactors.keys(),
    ...denominatorFactors.keys(),
  ]);

  for (const prime of allPrimes) {
    if (!basis.primes.includes(prime)) {
      throw new InvariantViolationError(
        `Prime ${prime.toString()} is outside the declared basis.`,
      );
    }
  }

  const exponents = basis.primes.map((prime) => {
    const numExp = numeratorFactors.get(prime) ?? 0n;
    const denExp = denominatorFactors.get(prime) ?? 0n;
    return numExp - denExp;
  });

  return createMonzo(basis, exponents);
}

export function toMonzoWithExtendedBasis(
  ratio: BigRational,
  basis: PrimeBasis,
): { basis: PrimeBasis; monzo: Monzo } {
  if (ratio.num <= 0n) {
    throw new InvariantViolationError(
      'Rational-to-monzo conversion requires a strictly positive ratio.',
    );
  }

  const numeratorFactors = factorExponentMap(ratio.num);
  const denominatorFactors = factorExponentMap(ratio.den);
  const requiredPrimes = [
    ...numeratorFactors.keys(),
    ...denominatorFactors.keys(),
  ];

  const extendedBasis = extendPrimeBasis(basis, requiredPrimes);
  return {
    basis: extendedBasis,
    monzo: toMonzoInBasis(ratio, extendedBasis),
  };
}

export function toMonzoAutoBasis(
  ratio: BigRational,
): { basis: PrimeBasis; monzo: Monzo } {
  if (ratio.num <= 0n) {
    throw new InvariantViolationError(
      'Rational-to-monzo conversion requires a strictly positive ratio.',
    );
  }

  const numeratorFactors = factorExponentMap(ratio.num);
  const denominatorFactors = factorExponentMap(ratio.den);
  const primeSet = new Set<bigint>([
    ...numeratorFactors.keys(),
    ...denominatorFactors.keys(),
  ]);
  const primes = [...primeSet].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const basis = createPrimeBasis(primes);

  return {
    basis,
    monzo: toMonzoInBasis(ratio, basis),
  };
}

export function fromMonzoInBasis(monzo: Monzo): BigRational {
  if (monzo.basis.primes.length !== monzo.exponents.length) {
    throw new InvariantViolationError(
      'Monzo exponent vector length must match basis length.',
    );
  }

  let numerator = 1n;
  let denominator = 1n;

  for (let i = 0; i < monzo.exponents.length; i += 1) {
    const exponent = monzo.exponents[i];
    const prime = monzo.basis.primes[i];
    if (exponent === undefined || prime === undefined) {
      throw new InvariantViolationError(
        'Monzo contains undefined basis or exponent entries.',
      );
    }

    if (exponent > 0n) {
      numerator *= powBigInt(prime, exponent);
    } else if (exponent < 0n) {
      denominator *= powBigInt(prime, -exponent);
    }
  }

  return BigRational.from(numerator, denominator);
}
