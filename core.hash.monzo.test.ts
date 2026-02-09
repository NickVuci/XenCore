import { describe, expect, it } from 'vitest';

import { createPrimeBasis } from './src/basis/basis';
import { InvariantViolationError } from './src/core/errors';
import { stableHashMonzoShape } from './src/core/hash';
import { createMonzo, fromSparseMonzo, hashMonzo } from './src/ji/types';

describe('core/hash monzo structural hashing', () => {
  it('hashes identical dense monzos to identical values', () => {
    const basis = createPrimeBasis([2n, 3n, 5n, 7n]);
    const a = createMonzo(basis, [-2n, 0n, 0n, 1n]);
    const b = createMonzo(basis, [-2n, 0n, 0n, 1n]);

    expect(hashMonzo(a)).toBe(hashMonzo(b));
  });

  it('hash is independent of sparse insertion order after canonicalization', () => {
    const basis = createPrimeBasis([2n, 3n, 5n, 7n]);
    const a = fromSparseMonzo(basis, [
      { prime: 2n, exponent: -2n },
      { prime: 7n, exponent: 1n },
    ]);
    const b = fromSparseMonzo(basis, [
      { prime: 7n, exponent: 1n },
      { prime: 2n, exponent: -2n },
    ]);

    expect(hashMonzo(a)).toBe(hashMonzo(b));
  });

  it('hash changes when basis-indexed structure changes', () => {
    const basis = createPrimeBasis([2n, 3n, 5n, 7n]);
    const a = createMonzo(basis, [-2n, 0n, 0n, 1n]);
    const b = createMonzo(basis, [-2n, 1n, 0n, 1n]);

    expect(hashMonzo(a)).not.toBe(hashMonzo(b));
  });

  it('rejects invalid hash inputs with mismatched lengths', () => {
    expect(() =>
      stableHashMonzoShape([2n, 3n, 5n], [-1n, 1n]),
    ).toThrow(InvariantViolationError);
  });
});
