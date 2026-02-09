// TODO: Define prime basis contracts.
export interface BasisPrimesSpec {}

export function isPrimeBigInt(n: bigint): boolean {
  if (n < 2n) {
    return false;
  }

  if (n === 2n) {
    return true;
  }

  if (n % 2n === 0n) {
    return false;
  }

  for (let divisor = 3n; divisor * divisor <= n; divisor += 2n) {
    if (n % divisor === 0n) {
      return false;
    }
  }

  return true;
}

export function primesUpTo(limit: bigint): readonly bigint[] {
  if (limit < 2n) {
    return [];
  }

  const primes: bigint[] = [];

  for (let candidate = 2n; candidate <= limit; candidate += 1n) {
    if (isPrimeBigInt(candidate)) {
      primes.push(candidate);
    }
  }

  return primes;
}

export function nextPrimeAfter(n: bigint): bigint {
  if (n < 1n) {
    return 2n;
  }

  let candidate = n + 1n;
  if (candidate % 2n === 0n) {
    if (candidate === 2n) {
      return 2n;
    }
    candidate += 1n;
  }

  while (!isPrimeBigInt(candidate)) {
    candidate += 2n;
  }

  return candidate;
}
