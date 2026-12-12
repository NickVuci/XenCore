// Exact integer linear algebra for temperament mappings and comma bases.
// Everything here is BigInt and exact; there are no floating-point paths.
import { InvariantViolationError } from '../core/errors';

export type IntegerMatrix = readonly (readonly bigint[])[];

function floorDiv(a: bigint, b: bigint): bigint {
  const q = a / b;
  return a % b !== 0n && a < 0n !== b < 0n ? q - 1n : q;
}

function absBig(value: bigint): bigint {
  return value < 0n ? -value : value;
}

function at(matrix: readonly (readonly bigint[])[], row: number, col: number): bigint {
  const value = matrix[row]?.[col];
  if (value === undefined) {
    throw new InvariantViolationError('Matrix access out of range.');
  }
  return value;
}

function assertRectangular(matrix: IntegerMatrix, columnCount?: number): number {
  const width = columnCount ?? matrix[0]?.length ?? 0;
  if (
    matrix.length > 64 ||
    width > 96 ||
    matrix.some((row) => row.some((x) => typeof x !== 'bigint' || x.toString(2).length > 513))
  )
    throw new InvariantViolationError('Matrix size limit.');
  for (const row of matrix) {
    if (row.length !== width) {
      throw new InvariantViolationError('Matrix rows must all have the same length.');
    }
  }
  return width;
}

function subtractMultiple(target: bigint[], source: readonly bigint[], factor: bigint): void {
  if (factor === 0n) {
    return;
  }
  for (let i = 0; i < target.length; i += 1) {
    target[i] = (target[i] ?? 0n) - factor * (source[i] ?? 0n);
    if (absBig(target[i]!).toString(2).length > 512)
      throw new InvariantViolationError('HNF intermediate limit.');
  }
}

/**
 * Row-style Hermite normal form: echelon form with positive pivots, every entry above a pivot
 * reduced into [0, pivot). Zero rows are removed. Rows are combined only by unimodular
 * operations, so the row lattice is unchanged (an enfactored matrix stays enfactored).
 */
export function hermiteNormalForm(matrix: IntegerMatrix): bigint[][] {
  const width = assertRectangular(matrix);
  const rows = matrix.map((row) => [...row]);
  let pivotRow = 0;

  for (let col = 0; col < width && pivotRow < rows.length; col += 1) {
    for (;;) {
      let best = -1;
      for (let i = pivotRow; i < rows.length; i += 1) {
        const value = at(rows, i, col);
        if (value !== 0n && (best < 0 || absBig(value) < absBig(at(rows, best, col)))) {
          best = i;
        }
      }
      if (best < 0) {
        break;
      }
      const swap = rows[pivotRow]!;
      rows[pivotRow] = rows[best]!;
      rows[best] = swap;

      const pivot = at(rows, pivotRow, col);
      let clear = true;
      for (let i = pivotRow + 1; i < rows.length; i += 1) {
        subtractMultiple(rows[i]!, rows[pivotRow]!, at(rows, i, col) / pivot);
        if (at(rows, i, col) !== 0n) {
          clear = false;
        }
      }
      if (clear) {
        break;
      }
    }

    if (pivotRow >= rows.length || at(rows, pivotRow, col) === 0n) {
      continue;
    }
    if (at(rows, pivotRow, col) < 0n) {
      rows[pivotRow] = rows[pivotRow]!.map((value) => -value);
    }
    const pivot = at(rows, pivotRow, col);
    for (let i = 0; i < pivotRow; i += 1) {
      subtractMultiple(rows[i]!, rows[pivotRow]!, floorDiv(at(rows, i, col), pivot));
    }
    pivotRow += 1;
  }

  return rows.filter((row) => row.some((value) => value !== 0n));
}

export function matrixRank(matrix: IntegerMatrix): number {
  return hermiteNormalForm(matrix).length;
}

/**
 * A basis of the integer kernel { x : M·x = 0 }, returned in Hermite normal form.
 * The kernel lattice of an integer matrix is saturated, so the basis is always defactored.
 */
export function integerNullspace(matrix: IntegerMatrix, columnCount: number): bigint[][] {
  if (!Number.isInteger(columnCount) || columnCount < 1 || columnCount > 32) {
    throw new InvariantViolationError('Nullspace column count must be a positive integer.');
  }
  assertRectangular(matrix, columnCount);
  const height = matrix.length;

  // Row-reduce [Mᵀ | I]; rows whose left block vanishes span the kernel.
  const augmented: bigint[][] = [];
  for (let j = 0; j < columnCount; j += 1) {
    const left = matrix.map((row) => row[j] ?? 0n);
    const right = Array.from({ length: columnCount }, (_, k) => (k === j ? 1n : 0n));
    augmented.push([...left, ...right]);
  }
  const reduced = hermiteNormalForm(augmented);
  const kernel = reduced
    .filter((row) => row.slice(0, height).every((value) => value === 0n))
    .map((row) => row.slice(height));

  return hermiteNormalForm(kernel);
}

export function dotInteger(a: readonly bigint[], b: readonly bigint[]): bigint {
  if (a.length !== b.length) {
    throw new InvariantViolationError('Vectors must have the same length.');
  }
  return a.reduce((sum, value, i) => sum + value * (b[i] ?? 0n), 0n);
}
