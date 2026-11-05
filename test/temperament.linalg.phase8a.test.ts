import { describe, expect, it } from 'vitest';

import { InvariantViolationError } from '../src/core/errors';
import {
  hermiteNormalForm,
  integerNullspace,
  matrixRank,
} from '../src/temperament/linalg';

function multiply(m: readonly (readonly bigint[])[], v: readonly bigint[]): bigint[] {
  return m.map((row) => row.reduce((sum, value, i) => sum + value * (v[i] ?? 0n), 0n));
}

describe('temperament/linalg phase 8A', () => {
  it('computes row Hermite normal form with positive pivots and reduced entries above them', () => {
    expect(hermiteNormalForm([[1n, 1n, 0n], [0n, 1n, 4n]])).toEqual([
      [1n, 0n, -4n],
      [0n, 1n, 4n],
    ]);
    expect(hermiteNormalForm([[12n, 19n, 28n], [19n, 30n, 44n]])).toEqual([
      [1n, 0n, -4n],
      [0n, 1n, 4n],
    ]);
    expect(hermiteNormalForm([[-2n, -4n], [0n, 0n]])).toEqual([[2n, 4n]]);
  });

  it('keeps enfactored rows enfactored', () => {
    expect(hermiteNormalForm([[2n, 4n, 6n]])).toEqual([[2n, 4n, 6n]]);
  });

  it('reports rank', () => {
    expect(matrixRank([[1n, 1n, 0n], [0n, 1n, 4n]])).toBe(2);
    expect(matrixRank([[1n, 2n], [2n, 4n]])).toBe(1);
    expect(matrixRank([])).toBe(0);
  });

  it('returns a saturated integer nullspace basis in Hermite normal form', () => {
    const meantone = [[1n, 1n, 0n], [0n, 1n, 4n]];
    const kernel = integerNullspace(meantone, 3);
    expect(kernel).toEqual([[4n, -4n, 1n]]);
    for (const vector of kernel) {
      expect(multiply(meantone, vector)).toEqual([0n, 0n]);
    }

    const septimal = [[1n, 1n, 0n, -3n], [0n, 1n, 4n, 10n]];
    const septimalKernel = integerNullspace(septimal, 4);
    expect(septimalKernel).toHaveLength(2);
    for (const vector of septimalKernel) {
      expect(multiply(septimal, vector)).toEqual([0n, 0n]);
    }
  });

  it('returns the identity basis for an empty matrix and nothing for full rank', () => {
    expect(integerNullspace([], 2)).toEqual([[1n, 0n], [0n, 1n]]);
    expect(integerNullspace([[1n, 0n], [0n, 1n]], 2)).toEqual([]);
  });

  it('rejects ragged matrices', () => {
    expect(() => hermiteNormalForm([[1n, 2n], [1n]])).toThrow(InvariantViolationError);
    expect(() => integerNullspace([[1n, 2n]], 3)).toThrow(InvariantViolationError);
  });
});
