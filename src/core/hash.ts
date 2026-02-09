import { InvariantViolationError } from './errors';
import { intervalExprStructuralKey } from './equality';
import { IntervalExpr } from './types';

const FNV64_OFFSET_BASIS = 0xcbf29ce484222325n;
const FNV64_PRIME = 0x100000001b3n;
const U64_MASK = 0xffffffffffffffffn;

function fnv1a64(input: string): bigint {
  const bytes = new TextEncoder().encode(input);
  let hash = FNV64_OFFSET_BASIS;

  for (const byte of bytes) {
    hash ^= BigInt(byte);
    hash = (hash * FNV64_PRIME) & U64_MASK;
  }

  return hash;
}

/**
 * Returns a deterministic 64-bit hex hash for the provided string.
 */
export function stableHashString(input: string): string {
  return fnv1a64(input).toString(16).padStart(16, '0');
}

/**
 * Returns a deterministic structural hash for dense monzo shape data.
 */
export function stableHashMonzoShape(
  basisPrimes: readonly bigint[],
  exponents: readonly bigint[],
): string {
  if (basisPrimes.length !== exponents.length) {
    throw new InvariantViolationError(
      'Monzo hash requires basis and exponent vectors of equal length.',
    );
  }

  const canonicalParts: string[] = [];
  for (let i = 0; i < basisPrimes.length; i += 1) {
    const prime = basisPrimes[i];
    const exponent = exponents[i];
    if (prime === undefined || exponent === undefined) {
      throw new InvariantViolationError(
        'Monzo hash encountered undefined basis or exponent entries.',
      );
    }
    canonicalParts.push(`${prime.toString()}:${exponent.toString()}`);
  }

  return stableHashString(`monzo|${canonicalParts.join('|')}`);
}

/**
 * Returns a deterministic structural hash for symbolic interval expressions.
 */
export function stableHashIntervalExpr(expr: IntervalExpr): string {
  return stableHashString(`expr|${intervalExprStructuralKey(expr)}`);
}
