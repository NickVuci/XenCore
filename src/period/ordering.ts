import { intervalExprStructuralKey } from '../core/equality';
import { SymbolicPeriodClass, canonicalizeSymbolicPeriodClass } from './mod';

export interface PeriodOrderingSpec {}

function compareLexicographic(a: string, b: string): -1 | 0 | 1 {
  if (a < b) {
    return -1;
  }
  if (a > b) {
    return 1;
  }
  return 0;
}

function compareBigInt(a: bigint, b: bigint): -1 | 0 | 1 {
  if (a < b) {
    return -1;
  }
  if (a > b) {
    return 1;
  }
  return 0;
}

/**
 * Structural ordering for symbolic period classes.
 *
 * Tie-break order:
 * 1) period structural key
 * 2) representative structural key
 * 3) shift value
 */
export function compareSymbolicPeriodClass(
  a: SymbolicPeriodClass,
  b: SymbolicPeriodClass,
): -1 | 0 | 1 {
  const left = canonicalizeSymbolicPeriodClass(a);
  const right = canonicalizeSymbolicPeriodClass(b);

  const periodOrder = compareLexicographic(
    intervalExprStructuralKey(left.period),
    intervalExprStructuralKey(right.period),
  );
  if (periodOrder !== 0) {
    return periodOrder;
  }

  const representativeOrder = compareLexicographic(
    intervalExprStructuralKey(left.representative),
    intervalExprStructuralKey(right.representative),
  );
  if (representativeOrder !== 0) {
    return representativeOrder;
  }

  return compareBigInt(left.shift, right.shift);
}
